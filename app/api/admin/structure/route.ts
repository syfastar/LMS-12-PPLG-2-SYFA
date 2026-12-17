import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageSchoolStructure } from "@/lib/permissions";
import {
  buildClassReferenceUniqueKey,
  buildClassReferenceLabel,
  createClassFromReference,
  createClassReference,
  createClassStructure,
  isValidClassGrade,
  normalizeSchoolLevel,
} from "@/lib/schoolStructure";

export const dynamic = "force-dynamic";

async function authorize() {
  const user = await getApiUser();
  if (!user) return { response: NextResponse.json({ error: "Belum login." }, { status: 401 }) };
  if (!canManageSchoolStructure(user.role)) {
    return { response: NextResponse.json({ error: "Aksi ini hanya untuk Admin atau Super Admin." }, { status: 403 }) };
  }
  if (typeof user.id !== "string") {
    return { response: NextResponse.json({ error: "Aksi ini memerlukan akun Lumina Prisma." }, { status: 409 }) };
  }
  return { user };
}

export async function GET() {
  const auth = await authorize();
  if (auth.response) return auth.response;
  const [classes, references, subjects, teachers, majors] = await Promise.all([
    prisma.kelas.findMany({
      include: {
        kelasReferensi: {
          select: {
            id: true,
            label: true,
            jenjang: true,
            tingkat: true,
            rombel: true,
            jurusan: { select: { nama: true } },
          },
        },
        _count: { select: { siswa: true, guruMapel: true } },
      },
      orderBy: { judul: "asc" },
    }),
    prisma.kelasReferensi.findMany({
      include: {
        jurusan: { select: { id: true, nama: true } },
        kelas: { select: { id: true, judul: true } },
        _count: { select: { siswa: true } },
      },
      orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
    }),
    prisma.mapel.findMany({
      include: { _count: { select: { kelasGuruMapel: true, asesmen: true, tugas: true, materi: true } } },
      orderBy: { nama: "asc" },
    }),
    prisma.user.findMany({ where: { role: Role.GURU, status: "AKTIF" }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    prisma.jurusan.findMany({ include: { _count: { select: { kelasReferensi: true } } }, orderBy: { nama: "asc" } }),
  ]);
  return NextResponse.json({ classes, references, subjects, teachers, majors });
}

export async function POST(request: Request) {
  const auth = await authorize();
  if (auth.response) return auth.response;
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const data = body as Record<string, unknown>;
  const action = typeof data.action === "string" ? data.action : "";

  try {
    if (action === "create-major") {
      const nama = typeof data.nama === "string" ? data.nama.trim() : "";
      if (!nama || nama.length > 150) {
        return NextResponse.json({ error: "Nama jurusan wajib diisi (maksimal 150 karakter)." }, { status: 400 });
      }
      const major = await prisma.jurusan.create({ data: { nama } });
      return NextResponse.json({ major }, { status: 201 });
    }

    if (action === "update-major") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      const nama = typeof data.nama === "string" ? data.nama.trim() : "";
      if (!id || !nama || nama.length > 150) {
        return NextResponse.json({ error: "Nama jurusan wajib diisi (maksimal 150 karakter)." }, { status: 400 });
      }
      const major = await prisma.$transaction(async (tx) => {
        const existing = await tx.jurusan.findUnique({
          where: { id },
          include: { kelasReferensi: { include: { kelas: { select: { id: true, judul: true } } } } },
        });
        if (!existing) return null;
        const updated = await tx.jurusan.update({ where: { id }, data: { nama } });
        for (const reference of existing.kelasReferensi) {
          if (reference.tingkat === null || !reference.rombel) continue;
          const nextLabel = buildClassReferenceLabel({
            jenjang: reference.jenjang,
            jurusanId: id,
            tingkat: reference.tingkat,
            rombel: reference.rombel,
          }, nama);
          await tx.kelasReferensi.update({ where: { id: reference.id }, data: { label: nextLabel } });
          if (reference.kelas?.judul === reference.label) {
            await tx.kelas.update({ where: { id: reference.kelas.id }, data: { judul: nextLabel } });
          }
        }
        return updated;
      });
      if (!major) return NextResponse.json({ error: "Jurusan tidak ditemukan." }, { status: 404 });
      return NextResponse.json({ major });
    }

    if (action === "delete-major") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      if (!id) return NextResponse.json({ error: "Pilih jurusan terlebih dahulu." }, { status: 400 });
      const major = await prisma.jurusan.findUnique({
        where: { id },
        include: { _count: { select: { kelasReferensi: true } } },
      });
      if (!major) return NextResponse.json({ error: "Jurusan tidak ditemukan." }, { status: 404 });
      if (major._count.kelasReferensi > 0) {
        return NextResponse.json({ error: `Jurusan masih digunakan oleh ${major._count.kelasReferensi} rombel.` }, { status: 409 });
      }
      await prisma.jurusan.delete({ where: { id } });
      return NextResponse.json({ deleted: true });
    }

    if (action === "create-reference") {
      const jenjang = typeof data.jenjang === "string" ? normalizeSchoolLevel(data.jenjang) : null;
      const jurusanId = typeof data.jurusanId === "string" && data.jurusanId ? data.jurusanId : null;
      const tingkat = Number(data.tingkat);
      const rombel = typeof data.rombel === "string" ? data.rombel.trim() : "";
      if (!jenjang || !Number.isInteger(tingkat) || !isValidClassGrade(jenjang, tingkat) || !rombel || rombel.length > 50) {
        return NextResponse.json({ error: "Pilih jenjang dan tingkat yang sesuai (SMP 7–9, SMA/SMK 10–12), lalu isi nama rombel." }, { status: 400 });
      }
      const result = await prisma.$transaction((tx) =>
        createClassReference(tx, { jenjang, jurusanId, tingkat, rombel }),
      );
      if (!result.created) {
        return NextResponse.json({ error: `Rombel "${result.label}" sudah terdaftar.` }, { status: 409 });
      }
      return NextResponse.json(result, { status: 201 });
    }

    if (action === "update-reference") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      const jenjang = typeof data.jenjang === "string" ? normalizeSchoolLevel(data.jenjang) : null;
      const jurusanId = typeof data.jurusanId === "string" && data.jurusanId ? data.jurusanId : null;
      const tingkat = Number(data.tingkat);
      const rombel = typeof data.rombel === "string" ? data.rombel.trim() : "";
      if (!id || !jenjang || !Number.isInteger(tingkat) || !isValidClassGrade(jenjang, tingkat) || !rombel || rombel.length > 50) {
        return NextResponse.json({ error: "Pilih jenjang dan tingkat yang sesuai (SMP 7–9, SMA/SMK 10–12), lalu isi nama rombel." }, { status: 400 });
      }
      const reference = await prisma.$transaction(async (tx) => {
        const existing = await tx.kelasReferensi.findUnique({
          where: { id },
          include: { jurusan: { select: { nama: true } }, kelas: { select: { id: true, judul: true } } },
        });
        if (!existing) return null;
        const jurusan = jurusanId
          ? await tx.jurusan.findUnique({ where: { id: jurusanId }, select: { id: true, nama: true } })
          : null;
        if (jurusanId && !jurusan) throw new Error("MAJOR_NOT_FOUND");
        const nextLabel = buildClassReferenceLabel({ jenjang, jurusanId, tingkat, rombel }, jurusan?.nama || null);
        const uniqueKey = buildClassReferenceUniqueKey({ jenjang, jurusanId, tingkat, rombel });
        const updated = await tx.kelasReferensi.update({
          where: { id },
          data: { label: nextLabel, uniqueKey, jenjang, tingkat, rombel, jurusanId },
        });
        if (existing.kelas?.judul === existing.label) {
          await tx.kelas.update({ where: { id: existing.kelas.id }, data: { judul: nextLabel } });
        }
        return updated;
      });
      if (!reference) return NextResponse.json({ error: "Rombel tidak ditemukan." }, { status: 404 });
      return NextResponse.json({ reference });
    }

    if (action === "delete-reference") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      if (!id) return NextResponse.json({ error: "Pilih rombel terlebih dahulu." }, { status: 400 });
      const reference = await prisma.kelasReferensi.findUnique({
        where: { id },
        include: { kelas: { select: { id: true } }, _count: { select: { siswa: true } } },
      });
      if (!reference) return NextResponse.json({ error: "Rombel tidak ditemukan." }, { status: 404 });
      if (reference.kelas || reference._count.siswa) {
        return NextResponse.json({
          error: "Rombel masih memiliki kelas pembelajaran atau siswa. Pindahkan datanya terlebih dahulu.",
        }, { status: 409 });
      }
      await prisma.kelasReferensi.delete({ where: { id } });
      return NextResponse.json({ deleted: true });
    }

    if (action === "create-class-from-reference") {
      const referenceId = typeof data.referenceId === "string" ? data.referenceId.trim() : "";
      if (!referenceId) return NextResponse.json({ error: "Pilih rombel terlebih dahulu." }, { status: 400 });
      const result = await prisma.$transaction((tx) => createClassFromReference(tx, referenceId));
      return NextResponse.json(result, { status: result.created ? 201 : 200 });
    }

    if (action === "bulk-create-classes-from-references") {
      if (!Array.isArray(data.referenceIds) || data.referenceIds.length < 1 || data.referenceIds.length > 500 ||
        data.referenceIds.some((id) => typeof id !== "string" || !id.trim())) {
        return NextResponse.json({ error: "Pilih 1 sampai 500 rombel yang valid." }, { status: 400 });
      }
      const results = await prisma.$transaction(async (tx) => {
        const created = [];
        for (const referenceId of [...new Set(data.referenceIds as string[])]) {
          created.push(await createClassFromReference(tx, referenceId));
        }
        return created;
      });
      return NextResponse.json({
        created: results.filter((result) => result.created).length,
        existing: results.filter((result) => !result.created).length,
      }, { status: 201 });
    }

    if (action === "update-class") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      const judul = typeof data.judul === "string" ? data.judul.trim() : "";
      const descriptionProvided = Object.prototype.hasOwnProperty.call(data, "deskripsi");
      const deskripsi = typeof data.deskripsi === "string" ? data.deskripsi.trim() : null;
      if (
        !id ||
        !judul ||
        judul.length > 150 ||
        (descriptionProvided && data.deskripsi !== null && typeof data.deskripsi !== "string") ||
        (deskripsi !== null && deskripsi.length > 5000)
      ) {
        return NextResponse.json({ error: "Pilih kelas dan isi nama kelas (maksimal 150 karakter)." }, { status: 400 });
      }
      const updateData: { judul: string; deskripsi?: string | null } = { judul };
      if (descriptionProvided) updateData.deskripsi = deskripsi;
      const kelas = await prisma.kelas.update({ where: { id }, data: updateData });
      return NextResponse.json({ kelas });
    }

    if (action === "sync-class-students") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      if (!id) return NextResponse.json({ error: "Pilih kelas terlebih dahulu." }, { status: 400 });
      const result = await prisma.$transaction(async (tx) => {
        const kelas = await tx.kelas.findUnique({
          where: { id },
          select: { id: true, kelasReferensi: { select: { siswa: { where: { role: Role.SISWA }, select: { id: true } } } } },
        });
        if (!kelas) return null;
        if (!kelas.kelasReferensi) throw new Error("CLASS_REFERENCE_REQUIRED");
        const created = await tx.kelasSiswa.createMany({
          data: kelas.kelasReferensi.siswa.map((student) => ({ kelasId: kelas.id, siswaId: student.id })),
          skipDuplicates: true,
        });
        return { added: created.count, students: kelas.kelasReferensi.siswa.length };
      });
      if (!result) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
      return NextResponse.json(result);
    }

    if (action === "remove-teacher-assignment") {
      const assignmentId = typeof data.assignmentId === "string" ? data.assignmentId.trim() : "";
      if (!assignmentId) return NextResponse.json({ error: "Pilih penugasan terlebih dahulu." }, { status: 400 });
      await prisma.kelasGuruMapel.delete({ where: { id: assignmentId } });
      return NextResponse.json({ deleted: true });
    }

    if (action === "delete-class") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      if (!id) return NextResponse.json({ error: "Pilih kelas terlebih dahulu." }, { status: 400 });
      const deleted = await prisma.$transaction(async (tx) => {
        const kelas = await tx.kelas.findUnique({ where: { id }, select: { id: true } });
        if (!kelas) return false;
        await tx.kelasSiswa.deleteMany({ where: { kelasId: id } });
        await tx.kelasGuruMapel.deleteMany({ where: { kelasId: id } });
        await tx.materiKelas.deleteMany({ where: { kelasId: id } });
        await tx.tugasKelas.deleteMany({ where: { kelasId: id } });
        await tx.asesmenKelas.deleteMany({ where: { kelasId: id } });
        await tx.pengumuman.updateMany({ where: { kelasId: id }, data: { kelasId: null } });
        await tx.kelas.delete({ where: { id } });
        return true;
      });
      if (!deleted) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
      return NextResponse.json({ deleted: true });
    }

    if (action === "delete-all-classes") {
      if (data.confirmation !== "HAPUS SEMUA KELAS") {
        return NextResponse.json({ error: "Ketik HAPUS SEMUA KELAS untuk melanjutkan." }, { status: 400 });
      }
      const deleted = await prisma.$transaction(async (tx) => {
        const classes = await tx.kelas.findMany({ select: { id: true } });
        const classIds = classes.map(({ id }) => id);
        if (!classIds.length) return 0;
        await tx.kelasSiswa.deleteMany();
        await tx.kelasGuruMapel.deleteMany();
        await tx.asesmenKelas.deleteMany();
        await tx.materiKelas.deleteMany();
        await tx.tugasKelas.deleteMany();
        await tx.pengumuman.updateMany({ where: { kelasId: { in: classIds } }, data: { kelasId: null } });
        const result = await tx.kelas.deleteMany({ where: { id: { in: classIds } } });
        return result.count;
      });
      return NextResponse.json({ deleted });
    }

    if (action === "create-subject") {
      const nama = typeof data.nama === "string" ? data.nama.trim() : "";
      if (!nama || nama.length > 150) return NextResponse.json({ error: "Nama mapel wajib diisi (maksimal 150 karakter)." }, { status: 400 });
      const subject = await prisma.mapel.upsert({ where: { nama }, create: { nama }, update: {} });
      return NextResponse.json({ subject }, { status: 201 });
    }

    if (action === "rename-subject") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      const nama = typeof data.nama === "string" ? data.nama.trim() : "";
      if (!id || !nama || nama.length > 150) {
        return NextResponse.json({ error: "Nama mapel wajib diisi (maksimal 150 karakter)." }, { status: 400 });
      }
      const existingSubject = await prisma.mapel.findUnique({ where: { id }, select: { id: true } });
      if (!existingSubject) return NextResponse.json({ error: "Mapel tidak ditemukan." }, { status: 404 });
      const subject = await prisma.mapel.update({ where: { id }, data: { nama } });
      return NextResponse.json({ subject });
    }

    if (action === "delete-subject") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      if (!id) return NextResponse.json({ error: "Pilih mata pelajaran terlebih dahulu." }, { status: 400 });
      const subject = await prisma.mapel.findUnique({
        where: { id },
        include: { _count: { select: { kelasGuruMapel: true, asesmen: true, tugas: true, materi: true } } },
      });
      if (!subject) return NextResponse.json({ error: "Mapel tidak ditemukan." }, { status: 404 });
      const usage = subject._count.kelasGuruMapel + subject._count.asesmen + subject._count.tugas + subject._count.materi;
      if (usage > 0) {
        return NextResponse.json({
          error: "Mapel masih dipakai oleh kelas, asesmen, tugas, atau materi. Lepas relasinya sebelum menghapus.",
        }, { status: 409 });
      }
      await prisma.mapel.delete({ where: { id } });
      return NextResponse.json({ deleted: true });
    }

    if (action === "bulk-subjects" || action === "bulk-majors") {
      const source = typeof data.names === "string" ? data.names : "";
      const namesByLowerCase = new Map<string, string>();
      for (const name of source.split(/\r?\n/).map((value) => value.trim()).filter(Boolean)) {
        if (!namesByLowerCase.has(name.toLocaleLowerCase("id-ID"))) {
          namesByLowerCase.set(name.toLocaleLowerCase("id-ID"), name);
        }
      }
      const names = [...namesByLowerCase.values()];
      if (!names.length || names.length > 1000 || names.some((name) => name.length > 150)) {
        return NextResponse.json({ error: "Masukkan 1 sampai 1000 nama, maksimal 150 karakter per nama." }, { status: 400 });
      }

      const existing = action === "bulk-subjects"
        ? await prisma.mapel.findMany({ where: { nama: { in: names } }, select: { nama: true } })
        : await prisma.jurusan.findMany({ where: { nama: { in: names } }, select: { nama: true } });
      const existingNames = new Set(existing.map((item) => item.nama.toLocaleLowerCase("id-ID")));
      const newNames = names.filter((nama) => !existingNames.has(nama.toLocaleLowerCase("id-ID")));
      const result = action === "bulk-subjects"
        ? await prisma.mapel.createMany({ data: newNames.map((nama) => ({ nama })), skipDuplicates: true })
        : await prisma.jurusan.createMany({ data: newNames.map((nama) => ({ nama })), skipDuplicates: true });
      return NextResponse.json({ created: result.count, existing: names.length - result.count }, { status: 201 });
    }

    if (action === "bulk-classes") {
      if (!Array.isArray(data.classes) || data.classes.length < 1 || data.classes.length > 500) {
        return NextResponse.json({ error: "Masukkan 1 sampai 500 baris kelas." }, { status: 400 });
      }
      let created = 0;
      let existing = 0;
      const issues: Array<{ row: number; reason: string }> = [];
      for (const [index, raw] of data.classes.entries()) {
        if (!raw || typeof raw !== "object") {
          issues.push({ row: index + 1, reason: "Format baris tidak valid." });
          continue;
        }
        const row = raw as Record<string, unknown>;
        const input = {
          jenjang: typeof row.jenjang === "string" ? normalizeSchoolLevel(row.jenjang) || "" : "",
          jurusan: typeof row.jurusan === "string" ? row.jurusan.trim() : "",
          tingkat: Number(row.tingkat),
          rombel: typeof row.rombel === "string" ? row.rombel.trim() : "",
        };
        if (!input.jenjang || input.jenjang.length > 50 || !input.jurusan || input.jurusan.length > 150 ||
          !Number.isInteger(input.tingkat) || !isValidClassGrade(input.jenjang, input.tingkat) || !input.rombel || input.rombel.length > 50) {
          issues.push({ row: index + 1, reason: "Jenjang atau tingkat tidak cocok, atau data rombel tidak lengkap." });
          continue;
        }
        try {
          const result = await prisma.$transaction((tx) => createClassStructure(tx, input));
          if (result.created) created += 1;
          else existing += 1;
        } catch (error) {
          if (error instanceof Error && error.message === "CLASS_LABEL_CONFLICT") {
            issues.push({ row: index + 1, reason: "Label kelas sudah digunakan oleh struktur berbeda." });
            continue;
          }
          throw error;
        }
      }
      return NextResponse.json({ created, existing, issues }, { status: 201 });
    }

    if (action === "assign-teacher") {
      const kelasId = typeof data.kelasId === "string" ? data.kelasId : "";
      const mapelId = typeof data.mapelId === "string" ? data.mapelId : "";
      const guruId = typeof data.guruId === "string" ? data.guruId : "";
      const [kelas, mapel, guru] = await Promise.all([
        prisma.kelas.findUnique({ where: { id: kelasId }, select: { id: true } }),
        prisma.mapel.findUnique({ where: { id: mapelId }, select: { id: true } }),
        prisma.user.findUnique({ where: { id: guruId }, select: { id: true, role: true, status: true } }),
      ]);
      if (!kelas || !mapel || !guru || guru.role !== Role.GURU || guru.status !== "AKTIF") {
        return NextResponse.json({ error: "Kelas, mapel, atau akun Guru tidak valid." }, { status: 400 });
      }
      const assignment = await prisma.kelasGuruMapel.upsert({
        where: { kelasId_guruId_mapelId: { kelasId, guruId, mapelId } },
        create: { kelasId, guruId, mapelId },
        update: {},
      });
      return NextResponse.json({ assignment }, { status: 201 });
    }

    if (action === "create-class") {
      const jenjang = typeof data.jenjang === "string" ? data.jenjang.trim() : "";
      const jurusanName = typeof data.jurusan === "string" ? data.jurusan.trim() : "";
      const rombel = typeof data.rombel === "string" ? data.rombel.trim() : "";
      const tingkat = Number(data.tingkat);
      if (!normalizeSchoolLevel(jenjang) || !jurusanName || jurusanName.length > 150 || !rombel || rombel.length > 50 || !Number.isInteger(tingkat) || !isValidClassGrade(jenjang, tingkat)) {
        return NextResponse.json({ error: "Jenjang dan tingkat tidak cocok (SMP 7–9, SMA/SMK 10–12), atau data wajib belum lengkap." }, { status: 400 });
      }
      const result = await prisma.$transaction((tx) => createClassStructure(tx, {
        jenjang,
        jurusan: jurusanName,
        tingkat,
        rombel,
      }));
      return NextResponse.json({ ...result, label: result.label }, { status: 201 });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && error.message === "CLASS_LABEL_CONFLICT") {
      return NextResponse.json({ error: "Label rombel sudah digunakan untuk struktur yang berbeda." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "MAJOR_NOT_FOUND") {
      return NextResponse.json({ error: "Jurusan yang dipilih tidak ditemukan." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "CLASS_REFERENCE_NOT_FOUND") {
      return NextResponse.json({ error: "Rombel yang dipilih tidak ditemukan." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "CLASS_REFERENCE_INVALID") {
      return NextResponse.json({ error: "Rombel ini memiliki jenjang/tingkat tidak valid. Perbaiki datanya sebelum membuat kelas." }, { status: 400 });
    }
    if (error instanceof Error && error.message === "CLASS_REFERENCE_REQUIRED") {
      return NextResponse.json({ error: "Kelas ini belum terhubung ke rombel, sehingga siswa tidak dapat disinkronkan." }, { status: 409 });
    }
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      if (action === "create-major" || action === "update-major") {
        return NextResponse.json({ error: "Nama jurusan tersebut sudah digunakan." }, { status: 409 });
      }
      if (action === "create-reference" || action === "update-reference") {
        return NextResponse.json({ error: "Kombinasi jenjang, jurusan, tingkat, dan rombel tersebut sudah digunakan." }, { status: 409 });
      }
      if (action === "rename-subject") {
        return NextResponse.json({ error: "Nama mapel tersebut sudah digunakan." }, { status: 409 });
      }
      return NextResponse.json({ error: "Data duplikat; periksa label rombel atau penugasan." }, { status: 409 });
    }
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Data yang akan diubah tidak ditemukan." }, { status: 404 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gagal menyimpan struktur sekolah." }, { status: 500 });
  }
}
