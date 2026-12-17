import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signToken, verifyToken } from "./token";
import { queryOne } from "./db";
import prisma from "./prisma";
import { homePathForRole } from "./rolePaths";

export const COOKIE = "lumina_session";
export const MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

export type StaffRole = "admin" | "guru" | "super_admin" | "kepsek" | "kurikulum";
export type SessionRole = "siswa" | StaffRole;

const prismaRoles = {
  ADMIN: "admin",
  SUPER_ADMIN: "super_admin",
  KEPSEK: "kepsek",
  KURIKULUM: "kurikulum",
  GURU: "guru",
  SISWA: "siswa",
} as const satisfies Record<string, SessionRole>;

const sessionRoles = new Set<string>(Object.values(prismaRoles));

export function createSessionToken(role: SessionRole, id: number | string) {
  return signToken({ role, sub: id }, MAX_AGE);
}

export function sessionCookieOptions(maxAge = MAX_AGE) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/** Muat pengguna dari database. Mengembalikan null jika tidak ada / nonaktif. */
export async function loadUser(role: SessionRole, id: number | string) {
  if (typeof id === "string" && !/^\d+$/.test(id)) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        nama: true,
        role: true,
        status: true,
        passwordSementara: true,
        nis: true,
        nip: true,
        kelasReferensi: { select: { label: true, jurusan: { select: { nama: true } } } },
        kelasSiswa: { select: { kelas: { select: { judul: true } } }, take: 1 },
      },
    });
    if (!user || user.status !== "AKTIF" || prismaRoles[user.role] !== role) return null;
    return {
      id: user.id,
      nama: user.nama,
      email: user.email,
      role,
      passwordSementara: user.passwordSementara,
      ...(role === "siswa"
        ? {
            nis: user.nis,
            kelas: user.kelasReferensi?.label || user.kelasSiswa[0]?.kelas.judul || "",
            jurusan: user.kelasReferensi?.jurusan?.nama || "",
            status: "Aktif",
          }
        : { nip: user.nip }),
    };
  }

  const uid = Number(id);
  if (!Number.isInteger(uid) || uid < 1) return null;

  if (role === "siswa") {
    const s = await queryOne(
      "SELECT id, nama, nis, kelas, jurusan, status, semester FROM siswa WHERE id = ? AND status = 'Aktif' LIMIT 1",
      [uid]
    );
    return s ? { ...s, role: "siswa" } : null;
  }
  const u = await queryOne("SELECT id, nama, nip, role FROM staff WHERE id = ? AND role = ? LIMIT 1", [uid, role]);
  return u ? { ...u } : null;
}

/** Pengguna yang sedang login (atau null). Dipakai halaman & API. */
export async function getSessionUser() {
  const store = await cookies(); // async sejak Next 15 (aman juga di Next 14)
  const payload = verifyToken(store.get(COOKIE)?.value);
  if (!payload || typeof payload.sub !== "string" && typeof payload.sub !== "number") return null;
  if (typeof payload.role !== "string" || !sessionRoles.has(payload.role)) return null;
  return loadUser(payload.role as SessionRole, payload.sub);
}

export const getApiUser = getSessionUser;

export function homePathFor(user) {
  return homePathForRole(user?.role);
}

export async function requireSiswa() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "siswa") redirect(homePathFor(user));
  if (user.passwordSementara) redirect("/ganti-password");
  return user;
}

export async function requireStaff(roles: readonly StaffRole[] = []) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.passwordSementara) redirect("/ganti-password");
  if (user.role === "siswa") redirect("/siswa/dashboard");
  if (roles.length > 0 && !roles.includes(user.role)) redirect(homePathFor(user));
  return user;
}
