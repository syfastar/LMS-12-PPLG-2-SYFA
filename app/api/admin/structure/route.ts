import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageSchoolStructure } from "@/lib/permissions";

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
  const [classes, references, subjects, teachers] = await Promise.all([
    prisma.kelas.findMany({
      include: { kelasReferensi: { select: { label: true } }, _count: { select: { siswa: true, guruMapel: true } } },
      orderBy: { judul: "asc" },
    }),
    prisma.kelasReferensi.findMany({
      include: { jurusan: { select: { nama: true } }, kelas: { select: { judul: true } } },
      orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
    }),
    prisma.mapel.findMany({ orderBy: { nama: "asc" } }),
    prisma.user.findMany({ where: { role: Role.GURU, status: "AKTIF" }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
  ]);
  return NextResponse.json({ classes, references, subjects, teachers });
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
      const label = `${tingkat} ${jurusanName} ${rombel}`;
      const result = await prisma.$transaction(async (tx) => {
        const jurusan = await tx.jurusan.upsert({
          where: { nama: jurusanName },
          create: { nama: jurusanName },
          update: {},
        });
        const reference = await tx.kelasReferensi.upsert({
          where: { label },
          create: { label, jenjang, tingkat, rombel, jurusanId: jurusan.id },
          update: {},
        });
        if (reference.jenjang !== jenjang || reference.tingkat !== tingkat ||
          reference.rombel !== rombel || reference.jurusanId !== jurusan.id) {
          throw new Error("CLASS_LABEL_CONFLICT");
        }
        const kelas = await tx.kelas.upsert({
          where: { kelasReferensiId: reference.id },
          create: { judul: label, kelasReferensiId: reference.id },
          update: {},
        });
        return { kelas, reference };
      });
      return NextResponse.json({ ...result, label }, { status: 201 });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && error.message === "CLASS_LABEL_CONFLICT") {
      return NextResponse.json({ error: "Label rombel sudah digunakan untuk struktur yang berbeda." }, { status: 409 });
    }
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Data duplikat; periksa label rombel atau penugasan." }, { status: 409 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gagal menyimpan struktur sekolah." }, { status: 500 });
  }
}
