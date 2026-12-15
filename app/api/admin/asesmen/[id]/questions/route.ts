import { NextResponse } from "next/server";
import { Role, TipeSoal } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageLearningContent } from "@/lib/permissions";

export const dynamic = "force-dynamic";

type OptionInput = { teks: string; isBenar: boolean };

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!canManageLearningContent(user.role) || typeof user.id !== "string") {
    return NextResponse.json({ error: "Tambah soal hanya untuk Super Admin atau Guru Prisma." }, { status: 403 });
  }

  const { id } = await context.params;
  const assessment = await prisma.asesmen.findUnique({
    where: { id },
    select: { id: true, guruId: true, status: true },
  });
  if (!assessment) return NextResponse.json({ error: "Asesmen tidak ditemukan." }, { status: 404 });
  if (user.role === "guru" && assessment.guruId !== user.id) {
    return NextResponse.json({ error: "Asesmen ini bukan milikmu." }, { status: 403 });
  }
  if (assessment.status === "SELESAI") {
    return NextResponse.json({ error: "Asesmen yang sudah selesai tidak dapat diubah." }, { status: 409 });
  }

  const existingQuestionCount = await prisma.soal.count({ where: { asesmenId: id } });
  if (existingQuestionCount > 0) {
    const activeAttempt = await prisma.submission.findFirst({
      where: {
        asesmenId: id,
        actor: { role: Role.SISWA },
        OR: [{ submittedAt: { not: null } }, { jawabanDraft: { not: null } }],
      },
      select: { id: true },
    });
    if (activeAttempt) {
      return NextResponse.json({ error: "Soal tidak dapat diubah setelah siswa mulai mengerjakan asesmen." }, { status: 409 });
    }
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Data soal tidak valid." }, { status: 400 });
  }
  const data = body as Record<string, unknown>;
  const pertanyaan = typeof data.pertanyaan === "string" ? data.pertanyaan.trim() : "";
  const tipe = data.tipe;
  if (!pertanyaan || pertanyaan.length > 10000) {
    return NextResponse.json({ error: "Pertanyaan wajib diisi (maksimal 10.000 karakter)." }, { status: 400 });
  }
  if (tipe !== TipeSoal.PILIHAN_GANDA && tipe !== TipeSoal.CHECKBOX && tipe !== TipeSoal.ESSAY) {
    return NextResponse.json({ error: "Pilih tipe soal yang valid." }, { status: 400 });
  }
  if (!Array.isArray(data.opsi)) {
    return NextResponse.json({ error: "Format opsi jawaban tidak valid." }, { status: 400 });
  }

  const options: OptionInput[] = [];
  for (const rawOption of data.opsi) {
    if (!rawOption || typeof rawOption !== "object") {
      return NextResponse.json({ error: "Opsi jawaban tidak valid." }, { status: 400 });
    }
    const option = rawOption as Record<string, unknown>;
    const teks = typeof option.teks === "string" ? option.teks.trim() : "";
    if (!teks || teks.length > 5000 || typeof option.isBenar !== "boolean") {
      return NextResponse.json({ error: "Setiap opsi harus memiliki teks yang valid dan status kunci jawaban." }, { status: 400 });
    }
    options.push({ teks, isBenar: option.isBenar });
  }

  if (tipe === TipeSoal.ESSAY && options.length !== 0) {
    return NextResponse.json({ error: "Soal esai tidak menggunakan opsi jawaban." }, { status: 400 });
  }
  if (tipe !== TipeSoal.ESSAY && (options.length < 2 || options.length > 20)) {
    return NextResponse.json({ error: "Soal pilihan harus memiliki 2 sampai 20 opsi." }, { status: 400 });
  }
  const correctCount = options.filter((option) => option.isBenar).length;
  if (tipe === TipeSoal.PILIHAN_GANDA && correctCount !== 1) {
    return NextResponse.json({ error: "Pilihan ganda harus memiliki tepat satu jawaban benar." }, { status: 400 });
  }
  if (tipe === TipeSoal.CHECKBOX && correctCount < 1) {
    return NextResponse.json({ error: "Pilih minimal satu jawaban benar." }, { status: 400 });
  }

  try {
    const question = await prisma.$transaction(async (tx) => {
      const lastQuestion = await tx.soal.findFirst({
        where: { asesmenId: id },
        orderBy: { urutan: "desc" },
        select: { urutan: true },
      });
      return tx.soal.create({
        data: {
          asesmenId: id,
          urutan: (lastQuestion?.urutan || 0) + 1,
          tipe,
          pertanyaan,
          opsi: { create: options.map((option, index) => ({ ...option, urutan: index + 1 })) },
        },
        include: { opsi: { orderBy: { urutan: "asc" } } },
      });
    });
    return NextResponse.json({ question }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Soal gagal disimpan." }, { status: 500 });
  }
}
