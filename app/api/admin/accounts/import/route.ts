import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Role, Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { getApiUser } from "@/lib/session";
import { canManageAccountRole } from "@/lib/permissions";
import { mapSpreadsheetRows, readSpreadsheet, SpreadsheetInputError } from "@/lib/spreadsheetImport";

export const dynamic = "force-dynamic";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const accountHeaders = {
  nama: ["nama", "nama lengkap", "nama siswa", "nama guru", "name"],
  email: ["email", "email login", "email siswa", "email guru"],
  nis: ["nis", "nomor induk siswa"],
  nip: ["nip", "nomor induk pegawai", "nomor induk pegawai negeri"],
  kelasRombel: ["kelas/rombel", "kelas rombel", "rombel", "kelas pembelajaran"],
};

function isUniqueConstraintError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function POST(request: Request) {
  const actor = await getApiUser();
  if (!actor) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (actor.role !== "admin" && actor.role !== "super_admin") {
    return NextResponse.json({ error: "Akses tidak diizinkan." }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const roleValue = form?.get("role");
  const file = form?.get("file");
  if (roleValue !== "SISWA" && roleValue !== "GURU") {
    return NextResponse.json({ error: "Pilih role Siswa atau Guru." }, { status: 400 });
  }
  if (!canManageAccountRole(actor.role, roleValue)) {
    return NextResponse.json({ error: "Role akun tidak dapat dikelola oleh akun ini." }, { status: 403 });
  }
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function" || typeof file.name !== "string") {
    return NextResponse.json({ error: "Pilih file .xlsx atau .csv terlebih dahulu." }, { status: 400 });
  }

  try {
    const matrix = await readSpreadsheet(file);
    const rows = mapSpreadsheetRows(matrix, accountHeaders);
    if (rows.length > 50) {
      return NextResponse.json({ error: "Maksimal 50 akun per impor agar password dapat dibuat dengan aman." }, { status: 400 });
    }
    const rombels = roleValue === "SISWA"
      ? await prisma.kelasReferensi.findMany({
        select: { id: true, label: true, kelas: { select: { id: true } } },
      })
      : [];
    const rombelByValue = new Map<string, (typeof rombels)[number]>();
    for (const rombel of rombels) {
      rombelByValue.set(rombel.id.toLocaleLowerCase("id-ID"), rombel);
      rombelByValue.set(rombel.label.toLocaleLowerCase("id-ID"), rombel);
    }

    const issues: Array<{ row: number; reason: string }> = [];
    const candidates: Array<{
      rowNumber: number;
      nama: string;
      email: string;
      nis: string | null;
      nip: string | null;
      kelasReferensiId: string | null;
      kelasId: string | null;
      kelasReferensiLabel: string | null;
      password: string;
    }> = [];
    const emailsInFile = new Set<string>();
    const identifiersInFile = new Set<string>();

    for (const row of rows) {
      const nama = row.values.nama || "";
      const email = (row.values.email || "").toLowerCase();
      const nis = roleValue === "SISWA" ? row.values.nis || "" : "";
      const nip = roleValue === "GURU" ? row.values.nip || "" : "";
      const rombelInput = roleValue === "SISWA" ? (row.values.kelasRombel || "").trim() : "";
      const selectedRombel = rombelInput ? rombelByValue.get(rombelInput.toLocaleLowerCase("id-ID")) : undefined;

      if (!nama || nama.length > 150) {
        issues.push({ row: row.rowNumber, reason: "Nama wajib diisi (maksimal 150 karakter)." });
      } else if (!emailPattern.test(email) || email.length > 191) {
        issues.push({ row: row.rowNumber, reason: "Email tidak valid." });
      } else if (roleValue === "SISWA" && (!nis || nis.length > 191)) {
        issues.push({ row: row.rowNumber, reason: "NIS wajib diisi (maksimal 191 karakter)." });
      } else if (roleValue === "SISWA" && !rombelInput) {
        issues.push({ row: row.rowNumber, reason: "Kelas/Rombel wajib diisi untuk akun Siswa." });
      } else if (roleValue === "SISWA" && !selectedRombel) {
        issues.push({ row: row.rowNumber, reason: "Kelas/Rombel tidak cocok dengan ID atau label rombel yang terdaftar." });
      } else if (roleValue === "GURU" && (!nip || nip.length > 30)) {
        issues.push({ row: row.rowNumber, reason: "NIP wajib diisi (maksimal 30 karakter)." });
      } else if (emailsInFile.has(email)) {
        issues.push({ row: row.rowNumber, reason: "Email duplikat di dalam file." });
      } else if ((roleValue === "SISWA" && identifiersInFile.has(nis)) ||
        (roleValue === "GURU" && identifiersInFile.has(nip))) {
        issues.push({ row: row.rowNumber, reason: `${roleValue === "SISWA" ? "NIS" : "NIP"} duplikat di dalam file.` });
      } else {
        emailsInFile.add(email);
        identifiersInFile.add(roleValue === "SISWA" ? nis : nip);
        candidates.push({
          rowNumber: row.rowNumber,
          nama,
          email,
          nis: roleValue === "SISWA" ? nis : null,
          nip: roleValue === "GURU" ? nip : null,
          kelasReferensiId: selectedRombel?.id || null,
          kelasId: selectedRombel?.kelas?.id || null,
          kelasReferensiLabel: selectedRombel?.label || null,
          password: `L${randomBytes(18).toString("base64url")}`,
        });
      }
    }

    const uniqueFilters: Prisma.UserWhereInput[] = candidates.flatMap((account) => [
      { email: account.email },
      ...(account.nis ? [{ nis: account.nis }] : []),
      ...(account.nip ? [{ nip: account.nip }] : []),
    ]);
    const existing = uniqueFilters.length
      ? await prisma.user.findMany({ where: { OR: uniqueFilters }, select: { email: true, nis: true, nip: true } })
      : [];
    const existingEmails = new Set(existing.map((user) => user.email.toLowerCase()));
    const existingNis = new Set(existing.flatMap((user) => user.nis ? [user.nis] : []));
    const existingNip = new Set(existing.flatMap((user) => user.nip ? [user.nip] : []));
    const newAccounts = candidates.filter((account) => {
      const duplicate = existingEmails.has(account.email) ||
        (account.nis !== null && existingNis.has(account.nis)) ||
        (account.nip !== null && existingNip.has(account.nip));
      if (duplicate) issues.push({ row: account.rowNumber, reason: "Email, NIS, atau NIP sudah terdaftar." });
      return !duplicate;
    });

    if (newAccounts.length) {
      await prisma.$transaction(async (tx) => {
        for (const account of newAccounts) {
          const createdUser = await tx.user.create({
            data: {
              nama: account.nama,
              email: account.email,
              password: hashPassword(account.password),
              passwordSementara: true,
              role: roleValue,
              ...(account.kelasReferensiId ? { kelasReferensiId: account.kelasReferensiId } : {}),
              ...(account.nis ? { nis: account.nis } : {}),
              ...(account.nip ? { nip: account.nip } : {}),
            },
            select: { id: true },
          });
          if (account.kelasId) {
            await tx.kelasSiswa.create({
              data: { kelasId: account.kelasId, siswaId: createdUser.id },
            });
          }
        }
      });
    }

    return NextResponse.json({
      created: newAccounts.length,
      skipped: issues.length,
      issues,
      credentials: newAccounts.map(({ rowNumber, nama, email, nis, nip, kelasReferensiLabel, password }) => ({
        row: rowNumber,
        nama,
        email,
        ...(nis ? { nis } : {}),
        ...(nip ? { nip } : {}),
        ...(kelasReferensiLabel ? { kelasRombel: kelasReferensiLabel } : {}),
        password,
      })),
    }, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "Ada data yang bersamaan dibuat oleh proses lain. Tidak ada akun dari file ini yang disimpan; coba impor ulang." }, { status: 409 });
    }
    if (error instanceof SpreadsheetInputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Impor akun gagal karena kesalahan server." }, { status: 500 });
  }
}
