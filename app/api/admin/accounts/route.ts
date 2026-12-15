import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { getApiUser } from "@/lib/session";
import { canManageAccountRole } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const roles = new Set<string>(Object.values(Role));
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function authorizeAccounts() {
  const user = await getApiUser();
  if (!user) return { response: NextResponse.json({ error: "Belum login." }, { status: 401 }) };
  if (user.role !== "super_admin" && user.role !== "admin") {
    return { response: NextResponse.json({ error: "Akses tidak diizinkan." }, { status: 403 }) };
  }
  return { user };
}

export async function GET() {
  const auth = await authorizeAccounts();
  if (auth.response) return auth.response;

  const users = await prisma.user.findMany({
    where: auth.user.role === "admin" ? { role: { in: [Role.SISWA, Role.GURU] } } : {},
    select: {
      id: true,
      nama: true,
      email: true,
      nis: true,
      nip: true,
      role: true,
      status: true,
      createdAt: true,
      kelasReferensiId: true,
      kelasReferensi: { select: { id: true, label: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const auth = await authorizeAccounts();
  if (auth.response) return auth.response;

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Data akun tidak valid." }, { status: 400 });
  }
  const data = body as Record<string, unknown>;
  const nama = typeof data.nama === "string" ? data.nama.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";
  const role = typeof data.role === "string" ? data.role : "";
  const nis = typeof data.nis === "string" ? data.nis.trim() : "";
  const nip = typeof data.nip === "string" ? data.nip.trim() : "";
  const kelasReferensiId = typeof data.kelasReferensiId === "string" ? data.kelasReferensiId.trim() : "";

  if (!nama || nama.length > 150) {
    return NextResponse.json({ error: "Nama wajib diisi (maksimal 150 karakter)." }, { status: 400 });
  }
  if (!emailPattern.test(email) || email.length > 191) {
    return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
  }
  if (!roles.has(role)) {
    return NextResponse.json({ error: "Role tidak valid." }, { status: 400 });
  }
  if (!canManageAccountRole(auth.user.role, role)) {
    return NextResponse.json({ error: "Admin hanya dapat membuat akun Siswa atau Guru." }, { status: 403 });
  }
  if (password.length < 12 || password.length > 200) {
    return NextResponse.json({ error: "Password harus berisi 12 sampai 200 karakter." }, { status: 400 });
  }
  if (role === Role.SISWA && !nis) {
    return NextResponse.json({ error: "NIS wajib diisi untuk akun Siswa." }, { status: 400 });
  }
  if (role === Role.SISWA && !kelasReferensiId) {
    return NextResponse.json({ error: "Pilih kelas/rombel untuk akun Siswa." }, { status: 400 });
  }
  if (role !== Role.SISWA && kelasReferensiId) {
    return NextResponse.json({ error: "Kelas/rombel hanya dapat ditetapkan ke akun Siswa." }, { status: 400 });
  }
  if (role === Role.GURU && (!nip || nip.length > 30)) {
    return NextResponse.json({ error: "NIP wajib diisi untuk akun Guru (maksimal 30 karakter)." }, { status: 400 });
  }

  try {
    const user = await prisma.$transaction(async (tx) => {
      const reference = role === Role.SISWA
        ? await tx.kelasReferensi.findUnique({
          where: { id: kelasReferensiId },
          select: { id: true, kelas: { select: { id: true } } },
        })
        : null;
      if (role === Role.SISWA && !reference) return null;

      const created = await tx.user.create({
        data: {
          nama,
          email,
          password: hashPassword(password),
          role: role as Role,
          ...(nis ? { nis } : {}),
          ...(role === Role.GURU ? { nip } : {}),
          ...(role === Role.SISWA ? { kelasReferensiId } : {}),
          passwordSementara: false,
        },
        select: {
          id: true,
          nama: true,
          email: true,
          nis: true,
          nip: true,
          role: true,
          status: true,
          createdAt: true,
          kelasReferensiId: true,
          kelasReferensi: { select: { id: true, label: true } },
        },
      });
      if (reference?.kelas) {
        await tx.kelasSiswa.create({
          data: { kelasId: reference.kelas.id, siswaId: created.id },
        });
      }
      return created;
    });
    if (!user) return NextResponse.json({ error: "Kelas/rombel yang dipilih tidak ditemukan." }, { status: 400 });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Email, NIS, atau NIP sudah digunakan." }, { status: 409 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gagal membuat akun." }, { status: 500 });
  }
}
