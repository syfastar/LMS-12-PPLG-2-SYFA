import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { calculateAssessmentScore } from "@/lib/assessmentScoring";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!["guru", "super_admin"].includes(user.role) || typeof user.id !== "string") {
    return NextResponse.json({ error: "Akses penilaian tidak diizinkan." }, { status: 403 });
  }

  const { id: assessmentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Data nilai tidak valid." }, { status: 400 });
  }
  const data = body as Record<string, unknown>;
  const submissionId = typeof data.submissionId === "string" ? data.submissionId : "";
  const soalId = typeof data.soalId === "string" ? data.soalId : "";
  const nilai = typeof data.nilai === "number" ? data.nilai : Number.NaN;
  if (!submissionId || !soalId || !Number.isFinite(nilai) || nilai < 0 || nilai > 100) {
    return NextResponse.json({ error: "Nilai harus antara 0 sampai 100." }, { status: 400 });
  }
  const roundedScore = Math.round(nilai * 10) / 10;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const assessment = await tx.asesmen.findUnique({
        where: { id: assessmentId },
        select: { id: true, guruId: true },
      });
      if (!assessment) throw new Error("ASSESSMENT_NOT_FOUND");
      if (user.role === "guru" && assessment.guruId !== user.id) throw new Error("ASSESSMENT_FORBIDDEN");

      const submission = await tx.submission.findFirst({
        where: {
          id: submissionId,
          asesmenId: assessmentId,
          submittedAt: { not: null },
          actor: { role: "SISWA" },
        },
        select: { id: true },
      });
      if (!submission) throw new Error("SUBMISSION_NOT_FOUND");

      const answer = await tx.jawabanSiswa.findUnique({
        where: { submissionId_soalId: { submissionId, soalId } },
        include: { soal: { select: { tipe: true } } },
      });
      if (!answer || answer.soal.tipe !== "ESSAY") throw new Error("ESSAY_ANSWER_NOT_FOUND");

      await tx.jawabanSiswa.update({
        where: { id: answer.id },
        data: { nilaiSoal: roundedScore },
      });
      const [questions, answers] = await Promise.all([
        tx.soal.findMany({
          where: { asesmenId: assessmentId },
          select: { id: true, tipe: true, opsi: { select: { id: true, isBenar: true } } },
        }),
        tx.jawabanSiswa.findMany({
          where: { submissionId },
          select: { soalId: true, nilaiSoal: true, opsiDipilih: { select: { opsiJawabanId: true } } },
        }),
      ]);
      const grade = calculateAssessmentScore(questions, answers);
      await tx.submission.update({
        where: { id: submissionId },
        data: {
          status: grade.essaysComplete ? "SELESAI" : "MENUNGGU_PENILAIAN",
          nilaiAkhir: grade.score,
          jumlahBenar: grade.objectiveCorrect,
          jumlahSoal: grade.totalQuestions,
        },
      });
      return { nilai: roundedScore, nilaiAkhir: grade.score, status: grade.essaysComplete ? "SELESAI" : "MENUNGGU_PENILAIAN" };
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ASSESSMENT_NOT_FOUND") return NextResponse.json({ error: "Asesmen tidak ditemukan." }, { status: 404 });
      if (error.message === "ASSESSMENT_FORBIDDEN") return NextResponse.json({ error: "Guru hanya dapat menilai asesmennya sendiri." }, { status: 403 });
      if (error.message === "SUBMISSION_NOT_FOUND") return NextResponse.json({ error: "Pengumpulan siswa tidak ditemukan." }, { status: 404 });
      if (error.message === "ESSAY_ANSWER_NOT_FOUND") return NextResponse.json({ error: "Jawaban esai tidak ditemukan." }, { status: 404 });
    }
    console.error(error);
    return NextResponse.json({ error: "Nilai asesmen gagal disimpan." }, { status: 500 });
  }
}
