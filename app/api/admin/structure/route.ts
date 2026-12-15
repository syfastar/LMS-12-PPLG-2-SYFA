import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageSchoolStructure } from "@/lib/permissions";
import { createClassStructure } from "@/lib/schoolStructure";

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
      include: { kelasReferensi: { select: { label: true } }, _count: { select: { siswa: true, guruMapel: true } } },
      orderBy: { judul: "asc" },
    }),
    prisma.kelasReferensi.findMany({
      include: { jurusan: { select: { nama: true } }, kelas: { select: { id: true, judul: true } } },
      orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
    }),
    prisma.mapel.findMany({
      include: { _count: { select: { kelasGuruMapel: true, asesmen: true, tugas: true, materi: true } } },
      orderBy: { nama: "asc" },
    }),
    prisma.user.findMany({ where: { role: Role.GURU, status: "AKTIF" }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    prisma.jurusan.findMany({ orderBy: { nama: "asc" } }),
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
        return NextResponse.json({ error: "ID dan nama mapel wajib diisi (maksimal 150 karakter)." }, { status: 400 });
      }
      const existingSubject = await prisma.mapel.findUnique({ where: { id }, select: { id: true } });
      if (!existingSubject) return NextResponse.json({ error: "Mapel tidak ditemukan." }, { status: 404 });
      const subject = await prisma.mapel.update({ where: { id }, data: { nama } });
      return NextResponse.json({ subject });
    }

    if (action === "delete-subject") {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      if (!id) return NextResponse.json({ error: "ID mapel wajib diisi." }, { status: 400 });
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
          jenjang: typeof row.jenjang === "string" ? row.jenjang.trim() : "",
          jurusan: typeof row.jurusan === "string" ? row.jurusan.trim() : "",
          tingkat: Number(row.tingkat),
          rombel: typeof row.rombel === "string" ? row.rombel.trim() : "",
        };
        if (!input.jenjang || input.jenjang.length > 50 || !input.jurusan || input.jurusan.length > 150 ||
          !Number.isInteger(input.tingkat) || input.tingkat < 1 || !input.rombel || input.rombel.length > 50) {
          issues.push({ row: index + 1, reason: "Jenjang, jurusan, tingkat, atau rombel tidak valid." });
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
      if (!jenjang || jenjang.length > 50 || !jurusanName || jurusanName.length > 150 || !rombel || rombel.length > 50 || !Number.isInteger(tingkat) || tingkat < 1) {
        return NextResponse.json({ error: "Jenjang, jurusan, tingkat positif, dan rombel wajib diisi." }, { status: 400 });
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
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      if (action === "rename-subject") {
        return NextResponse.json({ error: "Nama mapel tersebut sudah digunakan." }, { status: 409 });
      }
      return NextResponse.json({ error: "Data duplikat; periksa label rombel atau penugasan." }, { status: 409 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gagal menyimpan struktur sekolah." }, { status: 500 });
  }
}
