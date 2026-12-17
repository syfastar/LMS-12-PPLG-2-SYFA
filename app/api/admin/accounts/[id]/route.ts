import { NextResponse } from "next/server";
import { Role, StatusAkun } from "@prisma/client";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { getApiUser } from "@/lib/session";
import { canManageAccountRole } from "@/lib/permissions";
import { parseTeacherAssignments } from "@/lib/teacherAssignments";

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
  const profileProvided = ["nama", "nis", "nip", "jenisKelamin", "kelasReferensiId", "teacherAssignments", "password"]
    .some((key) => Object.prototype.hasOwnProperty.call(data, key));
  const has = (key: string) => Object.prototype.hasOwnProperty.call(data, key);
  const nama = typeof data.nama === "string" ? data.nama.trim() : "";
  const nis = typeof data.nis === "string" ? data.nis.trim() : "";
  const nip = typeof data.nip === "string" ? data.nip.trim() : "";
  const jenisKelamin = typeof data.jenisKelamin === "string" ? data.jenisKelamin : undefined;
  const kelasReferensiId = typeof data.kelasReferensiId === "string" ? data.kelasReferensiId.trim() : "";
  const password = typeof data.password === "string" ? data.password : "";
  const parsedAssignments = parseTeacherAssignments(data.teacherAssignments);
  if ((role && !roles.has(role)) || (status && !statuses.has(status)) || (!role && !status && !profileProvided)) {
    return NextResponse.json({ error: "Role atau status tidak valid." }, { status: 400 });
  }
  if (actor.role === "admin" && role) {
    return NextResponse.json({ error: "Admin tidak dapat mengubah role akun." }, { status: 403 });
  }
  if (has("nama") && (!nama || nama.length > 150)) {
    return NextResponse.json({ error: "Nama tidak valid." }, { status: 400 });
  }
  if (parsedAssignments.error) {
    return NextResponse.json({ error: parsedAssignments.error }, { status: 400 });
  }
  if (Object.prototype.hasOwnProperty.call(data, "jenisKelamin") &&
    jenisKelamin !== "PRIA" && jenisKelamin !== "PEREMPUAN") {
    return NextResponse.json({ error: "Pilih jenis kelamin Pria atau Perempuan." }, { status: 400 });
  }
  if (profileProvided && typeof data.password === "string" && password.length > 0 && (password.length < 12 || password.length > 200)) {
    return NextResponse.json({ error: "Password baru harus berisi 12 sampai 200 karakter." }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id },
        select: { id: true, role: true, status: true, kelasReferensiId: true, nis: true, nip: true },
      });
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

      const nextRole = role ? role as Role : target.role;
      const updateData: {
        role?: Role;
        status?: StatusAkun;
        nama?: string;
        nis?: string | null;
        nip?: string | null;
        jenisKelamin?: string;
        kelasReferensiId?: string | null;
        password?: string;
        passwordSementara?: boolean;
      } = {
        ...(role ? { role: nextRole } : {}),
        ...(status ? { status: status as StatusAkun } : {}),
      };

      if (profileProvided) {
        if (nextRole !== Role.GURU && parsedAssignments.assignments?.length) {
          throw new Error("INVALID_TEACHER_ASSIGNMENTS");
        }
        const roleChanged = nextRole !== target.role;
        if (nextRole === Role.SISWA && (roleChanged || has("nis") || has("kelasReferensiId"))) {
          const nextNis = has("nis") ? nis : target.nis || "";
          const nextReferenceId = has("kelasReferensiId") ? kelasReferensiId : target.kelasReferensiId || "";
          if (!nextNis || nextNis.length > 30 || !nextReferenceId) throw new Error("INVALID_STUDENT_PROFILE");
          const reference = await tx.kelasReferensi.findUnique({
            where: { id: nextReferenceId },
            select: { id: true, kelas: { select: { id: true } } },
          });
          if (!reference) throw new Error("CLASS_REFERENCE_NOT_FOUND");
          updateData.nis = nextNis;
          updateData.nip = null;
          updateData.kelasReferensiId = reference.id;
          if (target.kelasReferensiId && target.kelasReferensiId !== reference.id) {
            await tx.kelasSiswa.deleteMany({
              where: { siswaId: id, kelas: { kelasReferensiId: target.kelasReferensiId } },
            });
          }
          if (reference.kelas) {
            await tx.kelasSiswa.createMany({
              data: [{ kelasId: reference.kelas.id, siswaId: id }],
              skipDuplicates: true,
            });
          }
        } else if (nextRole === Role.GURU && (roleChanged || has("nip"))) {
          const nextNip = has("nip") ? nip : target.nip || "";
          if (!nextNip || nextNip.length > 30) throw new Error("INVALID_TEACHER_PROFILE");
          updateData.nis = null;
          updateData.nip = nextNip;
          updateData.kelasReferensiId = null;
        } else if (roleChanged && nextRole !== Role.GURU && nextRole !== Role.SISWA) {
          updateData.nis = null;
          updateData.nip = null;
          updateData.kelasReferensiId = null;
        }
        if (has("nama")) updateData.nama = nama;
        if (jenisKelamin) updateData.jenisKelamin = jenisKelamin;
        if (nextRole === Role.GURU && parsedAssignments.assignments) {
          const assignments = parsedAssignments.assignments;
          const [classCount, subjectCount] = assignments.length
            ? await Promise.all([
                tx.kelas.count({ where: { id: { in: assignments.map(({ kelasId }) => kelasId) } } }),
                tx.mapel.count({ where: { id: { in: assignments.map(({ mapelId }) => mapelId) } } }),
              ])
            : [0, 0];
          if (classCount !== new Set(assignments.map(({ kelasId }) => kelasId)).size ||
            subjectCount !== new Set(assignments.map(({ mapelId }) => mapelId)).size) {
            throw new Error("INVALID_TEACHER_ASSIGNMENTS");
          }
          await tx.kelasGuruMapel.deleteMany({ where: { guruId: id } });
          if (assignments.length) {
            await tx.kelasGuruMapel.createMany({ data: assignments, skipDuplicates: true });
          }
        }
        if (password) {
          updateData.password = hashPassword(password);
          updateData.passwordSementara = true;
        }
      }

      return tx.user.update({
        where: { id },
        data: updateData,
        select: {
          id: true,
          nama: true,
          email: true,
          nis: true,
          nip: true,
          role: true,
          status: true,
          createdAt: true,
          jenisKelamin: true,
          kelasReferensiId: true,
          kelasReferensi: {
            select: {
              id: true,
              label: true,
              jurusan: { select: { id: true, nama: true } },
              kelas: { select: { id: true, judul: true } },
            },
          },
          kelasGuruMapel: {
            select: {
              kelasId: true,
              mapelId: true,
              kelas: { select: { id: true, judul: true, kelasReferensi: { select: { label: true } } } },
              mapel: { select: { nama: true } },
            },
          },
        },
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
    if (error instanceof Error && error.message === "INVALID_STUDENT_PROFILE") {
      return NextResponse.json({ error: "Akun Siswa memerlukan NIS dan rombel yang valid." }, { status: 400 });
    }
    if (error instanceof Error && error.message === "INVALID_TEACHER_PROFILE") {
      return NextResponse.json({ error: "Akun Guru memerlukan NIP yang valid." }, { status: 400 });
    }
    if (error instanceof Error && error.message === "CLASS_REFERENCE_NOT_FOUND") {
      return NextResponse.json({ error: "Rombel yang dipilih tidak ditemukan." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "INVALID_TEACHER_ASSIGNMENTS") {
      return NextResponse.json({ error: "Pilih kelas dan mata pelajaran yang tersedia untuk penugasan Guru." }, { status: 400 });
    }
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Email, NIS, atau NIP sudah digunakan." }, { status: 409 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gagal mengubah akun." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getApiUser();
  if (!actor) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (actor.role !== "super_admin" && actor.role !== "admin") {
    return NextResponse.json({ error: "Akses tidak diizinkan." }, { status: 403 });
  }

  const { id } = await context.params;
  if (String(actor.id) === id) {
    return NextResponse.json({ error: "Akun yang sedang digunakan tidak dapat dihapus." }, { status: 409 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              materiDibuat: true,
              asesmenDibuat: true,
              pengumumanDibuat: true,
              tugasDibuat: true,
              tugasSubmission: true,
              submission: true,
              laporanReset: true,
            },
          },
        },
      });
      if (!target) throw new Error("ACCOUNT_NOT_FOUND");
      if (!canManageAccountRole(actor.role, target.role)) throw new Error("FORBIDDEN_ACCOUNT_ROLE");
      if (target.role === Role.SUPER_ADMIN && target.status === StatusAkun.AKTIF) {
        const remaining = await tx.user.count({
          where: { role: Role.SUPER_ADMIN, status: StatusAkun.AKTIF, NOT: { id } },
        });
        if (remaining === 0) throw new Error("LAST_SUPER_ADMIN");
      }

      const historyCount = Object.values(target._count).reduce((total, count) => total + count, 0);
      if (historyCount > 0) throw new Error("ACCOUNT_HAS_HISTORY");

      await tx.kelasSiswa.deleteMany({ where: { siswaId: id } });
      await tx.kelasGuruMapel.deleteMany({ where: { guruId: id } });
      await tx.user.delete({ where: { id } });
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND") {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN_ACCOUNT_ROLE") {
      return NextResponse.json({ error: "Admin hanya dapat menghapus akun Siswa atau Guru." }, { status: 403 });
    }
    if (error instanceof Error && error.message === "LAST_SUPER_ADMIN") {
      return NextResponse.json({ error: "Super Admin aktif terakhir tidak dapat dihapus." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "ACCOUNT_HAS_HISTORY") {
      return NextResponse.json({
        error: "Akun masih memiliki materi, tugas, asesmen, pengumuman, pengumpulan, penilaian, atau laporan reset. Nonaktifkan akun agar riwayat tetap tersimpan.",
      }, { status: 409 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gagal menghapus akun." }, { status: 500 });
  }
}
