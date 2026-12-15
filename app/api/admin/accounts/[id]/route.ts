import { NextResponse } from "next/server";
import { Role, StatusAkun } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageAccountRole } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const roles = new Set<string>(Object.values(Role));
const statuses = new Set<string>(Object.values(StatusAkun));

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getApiUser();
  if (!actor) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (actor.role !== "super_admin" && actor.role !== "admin") {
    return NextResponse.json({ error: "Akses tidak diizinkan." }, { status: 403 });
  }

  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Perubahan tidak valid." }, { status: 400 });
  }
  const data = body as Record<string, unknown>;
  const role = typeof data.role === "string" ? data.role : undefined;
  const status = typeof data.status === "string" ? data.status : undefined;
  if ((role && !roles.has(role)) || (status && !statuses.has(status)) || (!role && !status)) {
    return NextResponse.json({ error: "Role atau status tidak valid." }, { status: 400 });
  }
  if (actor.role === "admin" && role) {
    return NextResponse.json({ error: "Admin tidak dapat mengubah role akun." }, { status: 403 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id }, select: { id: true, role: true, status: true } });
      if (!target) return null;
      if (!canManageAccountRole(actor.role, target.role)) {
        throw new Error("FORBIDDEN_ACCOUNT_ROLE");
      }

      const removesSuperAdmin = target.role === Role.SUPER_ADMIN &&
        ((role && role !== Role.SUPER_ADMIN) || status === StatusAkun.NONAKTIF);
      if (removesSuperAdmin) {
        const remaining = await tx.user.count({
          where: {
            role: Role.SUPER_ADMIN,
            status: StatusAkun.AKTIF,
            NOT: { id },
          },
        });
        if (remaining === 0) throw new Error("LAST_SUPER_ADMIN");
      }

      return tx.user.update({
        where: { id },
        data: {
          ...(role ? { role: role as Role } : {}),
          ...(status ? { status: status as StatusAkun } : {}),
        },
        select: { id: true, nama: true, email: true, nis: true, nik: true, role: true, status: true, createdAt: true },
      });
    });
    if (!result) return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ user: result });
  } catch (error) {
    if (error instanceof Error && error.message === "LAST_SUPER_ADMIN") {
      return NextResponse.json({ error: "Super Admin aktif terakhir tidak dapat dinonaktifkan atau diturunkan rolenya." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN_ACCOUNT_ROLE") {
      return NextResponse.json({ error: "Admin hanya dapat mengubah status akun Siswa atau Guru." }, { status: 403 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gagal mengubah akun." }, { status: 500 });
  }
}
