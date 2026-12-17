import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Role, StatusAsesmen, TipeAsesmen } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageLearningContent } from "@/lib/permissions";
import { getUploadMime, MAX_UPLOAD_BYTES, safeUploadFileName } from "@/lib/fileUploads";

export const dynamic = "force-dynamic";
type ContentResource = "materi" | "tugas" | "asesmen";

function isContentResource(value: string): value is ContentResource {
  return value === "materi" || value === "tugas" || value === "asesmen";
}

async function authorize() {
  const user = await getApiUser();
  if (!user) return { response: NextResponse.json({ error: "Belum login." }, { status: 401 }) };
  if (!canManageLearningContent(user.role)) {
    return { response: NextResponse.json({ error: "Materi, tugas, dan asesmen hanya dapat dikelola oleh Guru." }, { status: 403 }) };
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

  let data: Record<string, unknown>;
  let file: File | null = null;
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ error: "Formulir konten tidak valid." }, { status: 400 });
    }
    const stringValue = (key: string) => {
      const value = form.get(key);
      return typeof value === "string" ? value : "";
    };
    const classIds = form.getAll("kelasIds").filter((value): value is string => typeof value === "string");
    data = {
      judul: stringValue("judul"),
      deskripsi: stringValue("deskripsi"),
      mapelId: stringValue("mapelId"),
      kelasIds: classIds,
      publishedAt: stringValue("publishedAt"),
      deadlineAt: stringValue("deadlineAt"),
      tipe: stringValue("tipe"),
      durasiMenit: stringValue("durasiMenit"),
      deadlineDurationMinutes: stringValue("deadlineDurationMinutes"),
      attachmentType: stringValue("attachmentType"),
      attachmentUrl: stringValue("attachmentUrl"),
    };
    const candidate = form.get("file");
    if (candidate instanceof File && candidate.size > 0) file = candidate;
  } else {
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    data = body as Record<string, unknown>;
  }
  const title = text(data.judul, 255);
  const description = text(data.deskripsi ?? data.isi, 20000);
  const mapelId = text(data.mapelId, 191) || null;
  const classIds = Array.isArray(data.kelasIds)
    ? [...new Set(data.kelasIds.filter((value): value is string => typeof value === "string" && value.length <= 191))]
    : [];
  const publishedAt = parseDate(data.publishedAt);
  const deadlineAt = parseDate(data.deadlineAt);
  const deadlineDurationMinutes = text(data.deadlineDurationMinutes, 20);
  const parsedDeadlineDuration = deadlineDurationMinutes === ""
    ? null
    : Number(deadlineDurationMinutes);

  if (!title) return NextResponse.json({ error: "Judul wajib diisi." }, { status: 400 });
  if (publishedAt === undefined || deadlineAt === undefined) {
    return NextResponse.json({ error: "Waktu publikasi atau deadline tidak valid." }, { status: 400 });
  }
  if (parsedDeadlineDuration != null &&
    (!Number.isInteger(parsedDeadlineDuration) || parsedDeadlineDuration < 1 || parsedDeadlineDuration > 10080)) {
    return NextResponse.json({ error: "Durasi deadline harus antara 1 sampai 10080 menit." }, { status: 400 });
  }
  if (deadlineAt && parsedDeadlineDuration != null) {
    return NextResponse.json({ error: "Pilih satu jenis deadline saja." }, { status: 400 });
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

  if (auth.user.role === "guru" && !mapelId) {
    return NextResponse.json({ error: "Guru harus memilih mata pelajaran yang ditugaskan." }, { status: 400 });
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
    let attachmentType = text(data.attachmentType ?? data.tipe, 50) || "LINK";
    let attachmentUrl = text(data.attachmentUrl ?? data.url, 1000);
    if (resource === "materi" || resource === "tugas") {
      if (attachmentType !== "LINK" && attachmentType !== "FILE") {
        return NextResponse.json({ error: "Pilih file atau tautan untuk lampiran." }, { status: 400 });
      }
      if (file && (attachmentType !== "FILE" || attachmentUrl)) {
        return NextResponse.json({ error: "Pilih satu sumber lampiran saja: file atau tautan." }, { status: 400 });
      }
      if (attachmentType === "LINK" && attachmentUrl && !/^https:\/\/\S+$/i.test(attachmentUrl)) {
        return NextResponse.json({ error: "Tautan lampiran harus menggunakan HTTPS." }, { status: 400 });
      }
      if (attachmentType === "FILE" && !file && attachmentUrl && !/^\/api\/berkas\/[\w-]+$/.test(attachmentUrl)) {
        return NextResponse.json({ error: "File lampiran tidak valid." }, { status: 400 });
      }
      if (resource === "materi" && !file && !attachmentUrl) {
        return NextResponse.json({ error: "Pilih file materi atau masukkan tautannya." }, { status: 400 });
      }
    } else if (file) {
      return NextResponse.json({ error: "Asesmen tidak menerima lampiran file." }, { status: 400 });
    }
    const fileName = file ? safeUploadFileName(file.name) : null;
    const fileMime = file && fileName ? getUploadMime(fileName) : null;
    if (file && file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Ukuran file maksimal 4 MB." }, { status: 413 });
    }
    if (file && !fileMime) {
      return NextResponse.json({ error: "Format file tidak didukung." }, { status: 400 });
    }

    if (resource === "materi") {
      const result = await prisma.$transaction(async (tx) => {
        if (file && fileName && fileMime) {
          const stored = await tx.berkasPrisma.create({
            data: {
              namaFile: fileName,
              mime: fileMime,
              ukuran: file.size,
              data: Buffer.from(await file.arrayBuffer()),
              uploaderId: auth.user.id,
              uploaderRole: auth.user.role === "guru" ? Role.GURU : Role.SUPER_ADMIN,
            },
            select: { id: true },
          });
          attachmentUrl = `/api/berkas/${stored.id}`;
        }
        return tx.materi.create({
          data: {
            guruId: auth.user.id, accessToken, judul: title,
            tipe: attachmentType, url: attachmentUrl,
            deskripsi: description || null, mapelId,
            kelasTujuan: { create: targets },
          },
          select: { id: true, judul: true },
        });
      });
      return NextResponse.json({ content: result }, { status: 201 });
    }

    if (resource === "tugas") {
      const result = await prisma.$transaction(async (tx) => {
        if (file && fileName && fileMime) {
          const stored = await tx.berkasPrisma.create({
            data: {
              namaFile: fileName,
              mime: fileMime,
              ukuran: file.size,
              data: Buffer.from(await file.arrayBuffer()),
              uploaderId: auth.user.id,
              uploaderRole: auth.user.role === "guru" ? Role.GURU : Role.SUPER_ADMIN,
            },
            select: { id: true },
          });
          attachmentUrl = `/api/berkas/${stored.id}`;
        }
        return tx.tugas.create({
          data: {
            guruId: auth.user.id, accessToken, judul: title,
            isi: description || null, mapelId, publishedAt: publishedAt || new Date(), deadlineAt,
            deadlineDurationMinutes: parsedDeadlineDuration,
            ...(attachmentUrl ? {
              lampiran: { create: { tipe: attachmentType, url: attachmentUrl, judul: fileName } },
            } : {}),
            kelasTujuan: { create: targets },
          },
          select: { id: true, judul: true },
        });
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
        deadlineDurationMinutes: parsedDeadlineDuration,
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
