import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";

type ContentResource = "materi" | "tugas" | "asesmen";

function isContentResource(value: string): value is ContentResource {
  return value === "materi" || value === "tugas" || value === "asesmen";
}

async function authorize(resource: string) {
  if (!isContentResource(resource)) return { response: NextResponse.json({ error: "Resource tidak ditemukan." }, { status: 404 }) };
  const user = await getApiUser();
  if (!user) return { response: NextResponse.json({ error: "Belum login." }, { status: 401 }) };
  if (user.role !== "guru" || typeof user.id !== "string") {
    return { response: NextResponse.json({ error: "Materi, tugas, dan asesmen hanya dapat dikelola oleh Guru." }, { status: 403 }) };
  }
  return { user, resource };
}

export async function PATCH(request: Request, context: { params: Promise<{ resource: string; id: string }> }) {
  const { resource, id } = await context.params;
  const auth = await authorize(resource);
  if (auth.response) return auth.response;
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Data perubahan tidak valid." }, { status: 400 });
  const judul = String(form.get("judul") || "").trim().slice(0, 255);
  const kelasIds: string[] = [...new Set(
    Array.from(form.getAll("kelasIds"))
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter((value) => value.length > 0),
  )];
  if (!judul) return NextResponse.json({ error: "Judul wajib diisi." }, { status: 400 });

  try {
    if (kelasIds.length) {
      const found = await prisma.kelas.count({ where: { id: { in: kelasIds } } });
      if (found !== kelasIds.length) return NextResponse.json({ error: "Satu atau lebih kelas tidak ditemukan." }, { status: 400 });
    }

    if (resource === "materi") {
      const current = await prisma.materi.findFirst({ where: { id, guruId: auth.user.id }, select: { id: true } });
      if (!current) return NextResponse.json({ error: "Materi tidak ditemukan." }, { status: 404 });
      await prisma.$transaction([
        prisma.materi.update({ where: { id }, data: { judul } }),
        prisma.materiKelas.deleteMany({ where: { materiId: id } }),
        prisma.materiKelas.createMany({ data: kelasIds.map((kelasId) => ({ materiId: id, kelasId })), skipDuplicates: true }),
      ]);
    } else if (resource === "tugas") {
      const current = await prisma.tugas.findFirst({ where: { id, guruId: auth.user.id }, select: { id: true } });
      if (!current) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
      await prisma.$transaction([
        prisma.tugas.update({ where: { id }, data: { judul } }),
        prisma.tugasKelas.deleteMany({ where: { tugasId: id } }),
        prisma.tugasKelas.createMany({ data: kelasIds.map((kelasId) => ({ tugasId: id, kelasId })), skipDuplicates: true }),
      ]);
    } else {
      const current = await prisma.asesmen.findFirst({ where: { id, guruId: auth.user.id }, select: { id: true } });
      if (!current) return NextResponse.json({ error: "Asesmen tidak ditemukan." }, { status: 404 });
      await prisma.$transaction([
        prisma.asesmen.update({ where: { id }, data: { judul } }),
        prisma.asesmenKelas.deleteMany({ where: { asesmenId: id } }),
        prisma.asesmenKelas.createMany({ data: kelasIds.map((kelasId) => ({ asesmenId: id, kelasId })), skipDuplicates: true }),
      ]);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Perubahan konten gagal disimpan." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ resource: string; id: string }> }) {
  const { resource, id } = await context.params;
  const auth = await authorize(resource);
  if (auth.response) return auth.response;
  try {
    if (resource === "materi") {
      const current = await prisma.materi.findFirst({ where: { id, guruId: auth.user.id }, select: { id: true } });
      if (!current) return NextResponse.json({ error: "Materi tidak ditemukan." }, { status: 404 });
      await prisma.$transaction([
        prisma.siswaMateriAccess.deleteMany({ where: { materiId: id } }),
        prisma.materiKelas.deleteMany({ where: { materiId: id } }),
        prisma.materi.delete({ where: { id } }),
      ]);
    } else if (resource === "tugas") {
      const current = await prisma.tugas.findFirst({ where: { id, guruId: auth.user.id }, select: { id: true } });
      if (!current) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
      await prisma.$transaction([
        prisma.tugasSubmission.deleteMany({ where: { tugasId: id } }),
        prisma.siswaTugasAccess.deleteMany({ where: { tugasId: id } }),
        prisma.tugasKelas.deleteMany({ where: { tugasId: id } }),
        prisma.lampiranTugas.deleteMany({ where: { tugasId: id } }),
        prisma.tugas.delete({ where: { id } }),
      ]);
    } else {
      const current = await prisma.asesmen.findFirst({ where: { id, guruId: auth.user.id }, select: { id: true } });
      if (!current) return NextResponse.json({ error: "Asesmen tidak ditemukan." }, { status: 404 });
      await prisma.$transaction([
        prisma.submission.deleteMany({ where: { asesmenId: id } }),
        prisma.siswaAsesmenAccess.deleteMany({ where: { asesmenId: id } }),
        prisma.asesmenKelas.deleteMany({ where: { asesmenId: id } }),
        prisma.asesmen.delete({ where: { id } }),
      ]);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Konten gagal dihapus." }, { status: 500 });
  }
}
