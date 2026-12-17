import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { getUploadMime, MAX_UPLOAD_BYTES, safeUploadFileName } from "@/lib/fileUploads";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (user.role !== "guru" || typeof user.id !== "string") {
    return NextResponse.json({ error: "Hanya Guru yang dapat membuat pengumuman." }, { status: 403 });
  }

  const { id: kelasId } = await context.params;
  const assignment = await prisma.kelasGuruMapel.findFirst({
    where: { guruId: user.id, kelasId },
    select: { id: true },
  });
  if (!assignment) {
    return NextResponse.json({ error: "Anda tidak ditugaskan pada kelas ini." }, { status: 403 });
  }

  const formData = await request.formData();
  const isi = formData.get("isi");
  const url = formData.get("url");
  const fileValue = formData.get("file");
  const file = fileValue instanceof File && fileValue.size > 0 ? fileValue : null;
  if (typeof isi !== "string" || !isi.trim() || isi.length > 10000) {
    return NextResponse.json({ error: "Isi pengumuman wajib diisi (maksimal 10.000 karakter)." }, { status: 400 });
  }
  if (fileValue && typeof fileValue !== "string" && !(fileValue instanceof File)) {
    return NextResponse.json({ error: "File lampiran tidak valid." }, { status: 400 });
  }
  if (file && typeof url === "string" && url.trim()) {
    return NextResponse.json({ error: "Pilih file atau tautan, bukan keduanya." }, { status: 400 });
  }
  if (typeof url === "string" && url.trim() && !/^https:\/\/\S+$/i.test(url.trim())) {
    return NextResponse.json({ error: "Tautan lampiran harus menggunakan HTTPS." }, { status: 400 });
  }

  const fileName = file ? safeUploadFileName(file.name) : null;
  const fileMime = file && fileName ? getUploadMime(fileName) : null;
  if (file && file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Ukuran file maksimal 4 MB." }, { status: 413 });
  }
  if (file && !fileMime) {
    return NextResponse.json({ error: "Format file tidak didukung." }, { status: 400 });
  }

  const post = await prisma.$transaction(async (tx) => {
    const announcement = await tx.pengumuman.create({
      data: { kelasId, authorId: user.id, isi: isi.trim() },
      select: { id: true },
    });
    let attachmentUrl = typeof url === "string" ? url.trim() : "";
    if (file && fileName && fileMime) {
      const stored = await tx.berkasPrisma.create({
        data: {
          namaFile: fileName,
          mime: fileMime,
          ukuran: file.size,
          data: Buffer.from(await file.arrayBuffer()),
          uploaderId: user.id,
          uploaderRole: Role.GURU,
        },
        select: { id: true },
      });
      attachmentUrl = `/api/berkas/${stored.id}`;
    }
    if (attachmentUrl) {
      await tx.lampiran.create({
        data: {
          pengumumanId: announcement.id,
          tipe: file ? "FILE" : "LINK",
          url: attachmentUrl,
          judul: fileName,
        },
      });
    }
    return announcement;
  });

  return NextResponse.json({ pengumuman: post }, { status: 201 });
}
