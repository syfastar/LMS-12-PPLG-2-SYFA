import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isMissingTableError, queryOne } from "@/lib/db";
import { verifyPassword, hashPassword } from "@/lib/password";
import { COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/session";
import { homePathForRole } from "@/lib/rolePaths";
import { adminRoleForUsername, loginGroupForRole, type LoginGroup } from "@/lib/loginRoles";

export const dynamic = "force-dynamic";

// Dipakai agar waktu respons tetap sama walau akun tidak ada
const DUMMY_HASH = hashPassword("bukan-password-asli");
const loginGroups = new Set<LoginGroup>(["admin", "guru", "siswa"]);

async function queryLegacyAccount(sql: string, identifier: string, tableName: string) {
  try {
    return await queryOne(sql, [identifier]);
  } catch (error) {
    if (isMissingTableError(error, tableName)) return null;
    throw error;
  }
}

/**
 * Satu form login untuk semua peran. Grup Admin mencakup Admin, Super Admin,
 * Kepsek, dan Kurikulum; Guru dan Siswa masuk melalui pilihan masing-masing.
 */
export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const identifier = String(body.identifier || "").trim();
  const password = String(body.password || "");
  const accountType = typeof body.accountType === "string" ? body.accountType : "";

  if (!identifier || !password) {
    return NextResponse.json({ error: "NIS, NIP/email, atau akun admin dan password wajib diisi." }, { status: 400 });
  }
  if (!loginGroups.has(accountType as LoginGroup)) {
    return NextResponse.json({ error: "Pilih jenis akun yang valid." }, { status: 400 });
  }

  try {
    const staff = await queryLegacyAccount(
      "SELECT id, password_hash, role FROM staff WHERE nip = ? LIMIT 1",
      identifier,
      "staff",
    );
    const siswa = await queryLegacyAccount(
      "SELECT id, password_hash, status FROM siswa WHERE nis = ? LIMIT 1",
      identifier,
      "siswa",
    );
    const normalizedIdentifier = identifier.toLowerCase();
    let account = await prisma.user.findFirst({
      where: accountType === "admin"
        ? {
            OR: [
              { email: normalizedIdentifier },
              ...(normalizedIdentifier.includes("@") ? [] : [{ email: `${normalizedIdentifier}@lumina.local` }]),
            ],
          }
        : accountType === "siswa"
          ? { nis: identifier }
          : { nip: identifier },
      select: { id: true, password: true, role: true, status: true, passwordSementara: true },
    });
    const adminRoleAlias = accountType === "admin" ? adminRoleForUsername(normalizedIdentifier) : null;
    if (!account && adminRoleAlias) {
      const accountsForRole = await prisma.user.findMany({
        where: { role: adminRoleAlias },
        select: { id: true, password: true, role: true, status: true, passwordSementara: true },
        take: 2,
      });
      if (accountsForRole.length === 1) account = accountsForRole[0];
    }

    // keduanya selalu dicek supaya waktu respons tidak membocorkan akun mana yang ada
    const staffPasswordOk = verifyPassword(password, staff ? staff.password_hash : DUMMY_HASH);
    const siswaPasswordOk = verifyPassword(password, siswa ? siswa.password_hash : DUMMY_HASH);
    const accountPasswordOk = verifyPassword(password, account ? account.password : DUMMY_HASH);
    const staffOk = staffPasswordOk && !!staff && loginGroupForRole(staff.role) === accountType;
    const siswaOk = siswaPasswordOk && !!siswa && accountType === "siswa";
    const accountOk = accountPasswordOk && !!account && loginGroupForRole(account.role) === accountType;

    let role = null;
    let id = null;
    let redirect = null;
    if (staffOk) {
      role = staff.role;
      id = staff.id;
      redirect = homePathForRole(staff.role);
    } else if (siswaOk) {
      if (siswa.status !== "Aktif") {
        return NextResponse.json({ error: "Akun ini tidak aktif. Hubungi admin sekolah." }, { status: 403 });
      }
      role = "siswa";
      id = siswa.id;
      redirect = "/siswa/dashboard";
    } else if (accountOk) {
      if (account.status !== "AKTIF") {
        return NextResponse.json({ error: "Akun ini tidak aktif. Hubungi admin sekolah." }, { status: 403 });
      }
      role = account.role.toLowerCase();
      id = account.id;
      redirect = account.passwordSementara ? "/ganti-password" : homePathForRole(account.role);
    } else {
      return NextResponse.json({ error: "NIS, NIP/email, atau password salah." }, { status: 401 });
    }

    const res = NextResponse.json({
      ok: true,
      role,
      redirect,
    });
    res.cookies.set(COOKIE, createSessionToken(role, id), sessionCookieOptions());
    return res;
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Tidak bisa masuk. Periksa koneksi database / SESSION_SECRET." }, { status: 500 });
  }
}
