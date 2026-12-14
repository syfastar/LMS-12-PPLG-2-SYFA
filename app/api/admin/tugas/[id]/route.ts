import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!["admin", "super_admin", "kepsek", "kurikulum", "guru"].includes(user.role) || typeof user.id !== "string") {
    return NextResponse.json({ error: "Akses tidak diizinkan." }, { status: 403 });
  }
  const { id } = await context.params;
  const task = await prisma.tugas.findUnique({
    where: { id },
    include: {
      guru: { select: { nama: true } },
      mapel: { select: { nama: true } },
      kelasTujuan: { include: { kelas: { select: { judul: true } } } },
      submission: {
        include: { actor: { select: { id: true, nama: true, role: true } } },
        orderBy: { submittedAt: "desc" },
      },
    },
  });
  if (!task) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
  if (user.role === "guru" && task.guruId !== user.id) {
    return NextResponse.json({ error: "Tugas ini bukan milik penugasanmu." }, { status: 403 });
  }
  return NextResponse.json({
    task: {
      id: task.id, judul: task.judul, isi: task.isi, guru: task.guru.nama,
      mapel: task.mapel?.nama || "—", deadlineAt: task.deadlineAt?.toISOString() || null,
      kelas: task.kelasTujuan.map(({ kelas }) => kelas.judul),
    },
    submissions: task.submission.map((submission) => ({
      id: submission.id, actor: submission.actor.nama, role: submission.actor.role,
      status: submission.status, jawaban: submission.jawabanText,
      submittedAt: submission.submittedAt?.toISOString() || null, nilai: submission.nilai,
    })),
  });
}
