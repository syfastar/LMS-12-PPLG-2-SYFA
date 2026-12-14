import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { StatusAsesmen, TipeAsesmen } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageLearningContent } from "@/lib/permissions";

export const dynamic = "force-dynamic";
type ContentResource = "materi" | "tugas" | "asesmen";

function isContentResource(value: string): value is ContentResource {
  return value === "materi" || value === "tugas" || value === "asesmen";
}

async function authorize() {
  const user = await getApiUser();
  if (!user) return { response: NextResponse.json({ error: "Belum login." }, { status: 401 }) };
  if (!canManageLearningContent(user.role)) {
    return { response: NextResponse.json({ error: "Akses hanya untuk Admin, Super Admin, atau Guru." }, { status: 403 }) };
  }
  if (typeof user.id !== "string") {
    return { response: NextResponse.json({ error: "Aksi ini memerlukan akun Lumina Prisma." }, { status: 409 }) };
  }
  return { user };
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parseDate(value: unknown) {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export async function GET(request: Request, context: { params: Promise<{ resource: string }> }) {
  const auth = await authorize();
  if (auth.response) return auth.response;
  const { resource } = await context.params;
  if (!isContentResource(resource)) return NextResponse.json({ error: "Resource tidak ditemukan." }, { status: 404 });

  const assignedClasses = auth.user.role === "guru"
    ? await prisma.kelasGuruMapel.findMany({ where: { guruId: auth.user.id }, select: { kelasId: true, mapelId: true } })
    : [];
  const [classes, subjects] = await Promise.all([
    prisma.kelas.findMany({
      where: auth.user.role === "guru" ? { id: { in: assignedClasses.map(({ kelasId }) => kelasId) } } : {},
      select: { id: true, judul: true },
      orderBy: { judul: "asc" },
    }),
    prisma.mapel.findMany({
      where: auth.user.role === "guru" ? { id: { in: assignedClasses.map(({ mapelId }) => mapelId) } } : {},
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
  ]);
  return NextResponse.json({ classes, subjects });
}

export async function POST(request: Request, context: { params: Promise<{ resource: string }> }) {
  const auth = await authorize();
  if (auth.response) return auth.response;
  const { resource } = await context.params;
  if (!isContentResource(resource)) return NextResponse.json({ error: "Resource tidak ditemukan." }, { status: 404 });

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const data = body as Record<string, unknown>;
  const title = text(data.judul, 255);
  const description = text(data.deskripsi ?? data.isi, 20000);
  const mapelId = text(data.mapelId, 191) || null;
  const classIds = Array.isArray(data.kelasIds)
    ? [...new Set(data.kelasIds.filter((value): value is string => typeof value === "string" && value.length <= 191))]
    : [];
  const publishedAt = parseDate(data.publishedAt);
  const deadlineAt = parseDate(data.deadlineAt);

  if (!title) return NextResponse.json({ error: "Judul wajib diisi." }, { status: 400 });
  if (!classIds.length) return NextResponse.json({ error: "Pilih minimal satu kelas tujuan." }, { status: 400 });
  if (publishedAt === undefined || deadlineAt === undefined) {
    return NextResponse.json({ error: "Waktu publikasi atau deadline tidak valid." }, { status: 400 });
  }
  if (publishedAt && deadlineAt && deadlineAt < publishedAt) {
    return NextResponse.json({ error: "Deadline harus setelah waktu publikasi." }, { status: 400 });
  }

  const [classes, subject] = await Promise.all([
    prisma.kelas.findMany({ where: { id: { in: classIds } }, select: { id: true } }),
    mapelId ? prisma.mapel.findUnique({ where: { id: mapelId }, select: { id: true } }) : Promise.resolve(null),
  ]);
  if (classes.length !== classIds.length || (mapelId && !subject)) {
    return NextResponse.json({ error: "Kelas atau mata pelajaran tidak ditemukan." }, { status: 400 });
  }

  if (auth.user.role === "guru") {
    const assigned = await prisma.kelasGuruMapel.findMany({
      where: {
        guruId: auth.user.id,
        kelasId: { in: classIds },
        ...(mapelId ? { mapelId } : {}),
      },
      select: { kelasId: true },
      distinct: ["kelasId"],
    });
    if (assigned.length !== classIds.length) {
      return NextResponse.json({ error: "Guru hanya dapat membuat konten untuk kelas dan mapel yang ditugaskan." }, { status: 403 });
    }
  }

  try {
    const accessToken = randomBytes(24).toString("base64url");
    const targets = classIds.map((kelasId) => ({ kelas: { connect: { id: kelasId } } }));
    if (resource === "materi") {
      const tipe = text(data.tipe, 50) || "LINK";
      const url = text(data.url, 1000);
      if (!/^(https:\/\/\S+|\/api\/berkas\/\d+)$/.test(url)) {
        return NextResponse.json({ error: "URL materi harus HTTPS atau tautan berkas Lumina." }, { status: 400 });
      }
      const result = await prisma.materi.create({
        data: {
          guruId: auth.user.id, accessToken, judul: title, tipe, url,
          deskripsi: description || null, mapelId,
          kelasTujuan: { create: targets },
        },
        select: { id: true, judul: true },
      });
      return NextResponse.json({ content: result }, { status: 201 });
    }

    if (resource === "tugas") {
      const result = await prisma.tugas.create({
        data: {
          guruId: auth.user.id, accessToken, judul: title,
          isi: description || null, mapelId, publishedAt: publishedAt || new Date(), deadlineAt,
          kelasTujuan: { create: targets },
        },
        select: { id: true, judul: true },
      });
      return NextResponse.json({ content: result }, { status: 201 });
    }

    const tipe = data.tipe;
    const durasiMenit = data.durasiMenit == null || data.durasiMenit === "" ? null : Number(data.durasiMenit);
    if (tipe !== TipeAsesmen.KUIS && tipe !== TipeAsesmen.UJIAN) {
      return NextResponse.json({ error: "Tipe asesmen harus KUIS atau UJIAN." }, { status: 400 });
    }
    if (durasiMenit != null && (!Number.isInteger(durasiMenit) || durasiMenit < 1 || durasiMenit > 600)) {
      return NextResponse.json({ error: "Durasi harus antara 1 sampai 600 menit." }, { status: 400 });
    }
    const result = await prisma.asesmen.create({
      data: {
        guruId: auth.user.id, accessToken, judul: title, tipe,
        mapelId, durasiMenit, deskripsi: description || null,
        status: StatusAsesmen.PROSES,
        publishedAt: publishedAt || new Date(),
        deadlineAt,
        kelasTujuan: { create: targets },
      },
      select: { id: true, judul: true },
    });
    return NextResponse.json({ content: result }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2003") {
      return NextResponse.json({ error: "Referensi kelas atau mata pelajaran tidak valid." }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Konten gagal dibuat." }, { status: 500 });
  }
}
