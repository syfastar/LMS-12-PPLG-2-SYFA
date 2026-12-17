import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { queryOne } from "@/lib/db";
import { getApiUser } from "@/lib/session";
import { toId } from "@/lib/resources";
import { getStudentClassIds } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function GET(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  if (!/^\d+$/.test(params.id)) {
    if (typeof user.id !== "string") return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
    const file = await prisma.berkasPrisma.findUnique({
      where: { id: params.id },
      select: { id: true, namaFile: true, mime: true, ukuran: true, data: true, uploaderId: true },
    });
    if (!file) return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });

    const url = `/api/berkas/${file.id}`;
    let allowed = file.uploaderId === user.id;
    if (!allowed && ["admin", "super_admin", "kepsek", "kurikulum"].includes(user.role)) {
      const [material, task, announcement] = await Promise.all([
        prisma.materi.findFirst({ where: { url }, select: { id: true } }),
        prisma.tugas.findFirst({ where: { lampiran: { some: { url } } }, select: { id: true } }),
        prisma.pengumuman.findFirst({ where: { lampiran: { some: { url } } }, select: { id: true } }),
      ]);
      allowed = Boolean(material || task || announcement);
    } else if (!allowed && user.role === "guru") {
      const assignments = await prisma.kelasGuruMapel.findMany({
        where: { guruId: user.id },
        select: { kelasId: true },
      });
      const classIds = assignments.map(({ kelasId }) => kelasId);
      const classAccess = {
        kelasTujuan: { some: { kelasId: { in: classIds } } },
      };
      const [material, task, announcement] = await Promise.all([
        prisma.materi.findFirst({ where: { url, OR: [{ guruId: user.id }, classAccess] }, select: { id: true } }),
        prisma.tugas.findFirst({ where: { lampiran: { some: { url } }, OR: [{ guruId: user.id }, classAccess] }, select: { id: true } }),
        prisma.pengumuman.findFirst({ where: { lampiran: { some: { url } }, kelasId: { in: classIds } }, select: { id: true } }),
      ]);
      allowed = Boolean(material || task || announcement);
    } else if (!allowed && user.role === "siswa") {
      const classIds = await getStudentClassIds(user.id);
      const access = {
        OR: [
          { kelasTujuan: { some: { kelasId: { in: classIds } } } },
          { siswaAccess: { some: { siswaId: user.id } } },
        ],
      };
      const [material, task, announcement] = await Promise.all([
        prisma.materi.findFirst({ where: { url, ...access }, select: { id: true } }),
        prisma.tugas.findFirst({
          where: { lampiran: { some: { url } }, publishedAt: { lte: new Date() }, ...access },
          select: { id: true },
        }),
        prisma.pengumuman.findFirst({
          where: { lampiran: { some: { url } }, kelasId: { in: classIds } },
          select: { id: true },
        }),
      ]);
      allowed = Boolean(material || task || announcement);
    }
    if (!allowed) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 404 });

    const inline = file.mime === "application/pdf" || file.mime.startsWith("image/");
    const namaAman = encodeURIComponent(file.namaFile);
    return new NextResponse(Buffer.from(file.data), {
      status: 200,
      headers: {
        "Content-Type": file.mime,
        "Content-Length": String(file.ukuran),
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${namaAman}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    });
  }

  const id = toId(params.id);
  if (!id) return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });

  const f = await queryOne(
    "SELECT id, nama_file, mime, ukuran, data, uploader_role, uploader_id FROM berkas WHERE id = ? LIMIT 1",
    [id]
  );
  if (!f) return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });

  if (user.role === "siswa") {
    // siswa hanya boleh membuka file miliknya sendiri atau materi untuk kelasnya
    const milikSendiri = f.uploader_role === "siswa" && Number(f.uploader_id) === Number(user.id);
    const materi = milikSendiri
      ? true
      : await queryOne("SELECT id FROM materi WHERE file_url = ? AND kelas = ? LIMIT 1", [`/api/berkas/${id}`, user.kelas]);
    if (!materi) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  }

  const inline = f.mime === "application/pdf" || f.mime.startsWith("image/");
  const namaAman = encodeURIComponent(f.nama_file);
  return new NextResponse(f.data, {
    status: 200,
    headers: {
      "Content-Type": f.mime,
      "Content-Length": String(f.ukuran),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${namaAman}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=0, must-revalidate",
    },
  });
}
