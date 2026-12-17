import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ resource: string }> }) {
  const { resource } = await context.params;
  if (!["materi", "tugas", "asesmen"].includes(resource)) {
    return NextResponse.json({ error: "Resource tidak ditemukan." }, { status: 404 });
  }
  const user = await getApiUser();
  if (!user || user.role !== "guru" || typeof user.id !== "string") {
    return NextResponse.json({ error: "Materi, tugas, dan asesmen hanya dapat dihapus oleh Guru." }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const confirmation = searchParams.get("confirmation") || "";
  const phrase = `HAPUS SEMUA ${resource.toUpperCase()}`;
  if (confirmation !== phrase) {
    return NextResponse.json({ error: `Ketik ${phrase} untuk melanjutkan.` }, { status: 400 });
  }

  try {
    if (resource === "materi") {
      const result = await prisma.$transaction(async (tx) => {
        const ids = await tx.materi.findMany({ where: { guruId: user.id }, select: { id: true } });
        const idList = ids.map((item) => item.id);
        await tx.siswaMateriAccess.deleteMany({ where: { materiId: { in: idList } } });
        await tx.materiKelas.deleteMany({ where: { materiId: { in: idList } } });
        return tx.materi.deleteMany({ where: { guruId: user.id } });
      });
      return NextResponse.json({ deleted: result.count });
    }
    if (resource === "tugas") {
      const result = await prisma.$transaction(async (tx) => {
        const ids = await tx.tugas.findMany({ where: { guruId: user.id }, select: { id: true } });
        const idList = ids.map((item) => item.id);
        await tx.tugasSubmission.deleteMany({ where: { tugasId: { in: idList } } });
        await tx.siswaTugasAccess.deleteMany({ where: { tugasId: { in: idList } } });
        await tx.tugasKelas.deleteMany({ where: { tugasId: { in: idList } } });
        await tx.lampiranTugas.deleteMany({ where: { tugasId: { in: idList } } });
        return tx.tugas.deleteMany({ where: { guruId: user.id } });
      });
      return NextResponse.json({ deleted: result.count });
    }
    const asesmens = await prisma.asesmen.findMany({ where: { guruId: user.id }, select: { id: true } });
    await prisma.$transaction(async (tx) => {
      await tx.submission.deleteMany({ where: { asesmenId: { in: asesmens.map((item) => item.id) } } });
      await tx.siswaAsesmenAccess.deleteMany({ where: { asesmenId: { in: asesmens.map((item) => item.id) } } });
      await tx.asesmenKelas.deleteMany({ where: { asesmenId: { in: asesmens.map((item) => item.id) } } });
      await tx.asesmen.deleteMany({ where: { guruId: user.id } });
    });
    return NextResponse.json({ deleted: asesmens.length });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Konten gagal dihapus massal." }, { status: 500 });
  }
}
