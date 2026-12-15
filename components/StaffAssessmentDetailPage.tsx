import { notFound, redirect } from "next/navigation";
import { Role, TipeSoal } from "@prisma/client";
import { requireStaff } from "@/lib/session";
import prisma from "@/lib/prisma";
import AssessmentResultsExport, { type AssessmentResultRow } from "@/components/AssessmentResultsExport";
import AssessmentPackageExport, { type AssessmentPackage } from "@/components/AssessmentPackageExport";
import AssessmentQuestionManager from "@/components/AssessmentQuestionManager";
import AssessmentEssayGrading from "@/components/AssessmentEssayGrading";
import { canManageLearningContent } from "@/lib/permissions";

export default async function StaffAssessmentDetailPage({ id }: { id: string }) {
  const user = await requireStaff();
  const portal = user.role === "super_admin" ? "/super-admin" : `/${user.role}`;
  if (typeof user.id !== "string") redirect(`${portal}/asesmen`);
  if (!["super_admin", "guru", "kepsek", "kurikulum"].includes(user.role)) notFound();

  const assessment = await prisma.asesmen.findUnique({
    where: { id },
    include: {
      guru: { select: { nama: true } },
      mapel: { select: { nama: true } },
      kelasTujuan: { include: { kelas: { select: { judul: true } } } },
      soal: {
        orderBy: [{ urutan: "asc" }, { id: "asc" }],
        include: {
          opsi: {
            orderBy: [{ urutan: "asc" }, { id: "asc" }],
            select: canManageLearningContent(user.role)
              ? { id: true, teks: true, isBenar: true }
              : { id: true, teks: true },
          },
        },
      },
    },
  });
  if (!assessment || (user.role === "guru" && assessment.guruId !== user.id)) notFound();
  const canExportKeys = canManageLearningContent(user.role);
  const packageData: AssessmentPackage = {
    title: assessment.judul,
    type: assessment.tipe,
    subject: assessment.mapel?.nama || "",
    classes: assessment.kelasTujuan.map(({ kelas }) => kelas.judul),
    durationMinutes: assessment.durasiMenit,
    publishedAt: assessment.publishedAt?.toISOString() || null,
    deadlineAt: assessment.deadlineAt?.toISOString() || null,
    description: assessment.deskripsi || "",
    questions: assessment.soal.map((question) => ({
      type: question.tipe,
      prompt: question.pertanyaan,
      options: question.opsi.map((option) => ({
        text: option.teks,
        correct: "isBenar" in option ? option.isBenar : false,
      })),
    })),
  };
  const submissions = await prisma.submission.findMany({
    where: { asesmenId: id, submittedAt: { not: null }, actor: { role: Role.SISWA } },
    select: {
      id: true,
      status: true,
      submittedAt: true,
      nilaiAkhir: true,
      jumlahBenar: true,
      jumlahSoal: true,
      actor: {
        select: {
          nama: true,
          nis: true,
          kelasReferensi: { select: { label: true } },
          kelasSiswa: { select: { kelas: { select: { judul: true } } } },
        },
      },
    },
    orderBy: { submittedAt: "asc" },
  });
  const resultRows: AssessmentResultRow[] = submissions.map((submission) => ({
    nama: submission.actor.nama,
    nis: submission.actor.nis || "",
    kelas: [...new Set([
      submission.actor.kelasReferensi?.label,
      ...submission.actor.kelasSiswa.map(({ kelas }) => kelas.judul),
    ].filter((label): label is string => !!label))].join(", "),
    nilai: submission.nilaiAkhir,
    benar: submission.jumlahBenar,
    jumlahSoal: submission.jumlahSoal,
    dikumpulkan: submission.submittedAt!.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }),
  }));
  const pendingEssaySubmissions = canExportKeys
    ? await prisma.submission.findMany({
        where: {
          asesmenId: id,
          submittedAt: { not: null },
          actor: { role: Role.SISWA },
          jawaban: { some: { soal: { tipe: TipeSoal.ESSAY } } },
        },
        select: {
          id: true,
          status: true,
          submittedAt: true,
          nilaiAkhir: true,
          actor: {
            select: {
              nama: true,
              kelasReferensi: { select: { label: true } },
              kelasSiswa: { select: { kelas: { select: { judul: true } } } },
            },
          },
          jawaban: {
            where: { soal: { tipe: TipeSoal.ESSAY } },
            select: {
              id: true,
              soalId: true,
              jawabanEssay: true,
              nilaiSoal: true,
              soal: { select: { urutan: true, pertanyaan: true } },
            },
          },
        },
        orderBy: { submittedAt: "asc" },
      })
    : [];
  const essaySubmissions = pendingEssaySubmissions.map((submission) => ({
      id: submission.id,
      siswa: submission.actor.nama,
      kelas: [...new Set([
        submission.actor.kelasReferensi?.label,
        ...submission.actor.kelasSiswa.map(({ kelas }) => kelas.judul),
      ].filter((label): label is string => !!label))].join(", "),
      submittedAt: submission.submittedAt!.toISOString(),
      status: submission.status,
      nilaiAkhir: submission.nilaiAkhir,
      answers: submission.jawaban
        .sort((a, b) => a.soal.urutan - b.soal.urutan)
        .map((answer) => ({
          id: answer.id,
          soalId: answer.soalId,
          urutan: answer.soal.urutan,
          pertanyaan: answer.soal.pertanyaan,
          jawaban: answer.jawabanEssay || "",
          nilai: answer.nilaiSoal,
        })),
    }));
  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6 md:p-8">
        <section className="rounded-xl border bg-white p-5">
          <h1 className="text-2xl font-semibold">{assessment.judul}</h1>
          <p className="mt-2 text-sm text-gray-600">
            {assessment.tipe} · {assessment.mapel?.nama || "—"} · Guru: {assessment.guru.nama}
          </p>
          <p className="mt-1 text-sm text-gray-600">Kelas: {assessment.kelasTujuan.map(({ kelas }) => kelas.judul).join(", ") || "Tidak ditentukan"}</p>
          <p className="mt-1 text-sm text-gray-600">Status: {assessment.status}</p>
        </section>
        {canExportKeys && (
          <AssessmentQuestionManager
            assessmentId={assessment.id}
            initialQuestions={assessment.soal.map((question) => ({
              id: question.id,
              urutan: question.urutan,
              tipe: question.tipe,
              pertanyaan: question.pertanyaan,
              opsi: question.opsi.map((option) => ({
                id: option.id,
                teks: option.teks,
                isBenar: "isBenar" in option ? option.isBenar : false,
              })),
            }))}
          />
        )}
        {canExportKeys && (
          <AssessmentEssayGrading assessmentId={assessment.id} initialSubmissions={essaySubmissions} />
        )}
        <AssessmentPackageExport assessment={packageData} includeKeys={canExportKeys} />
        <AssessmentResultsExport title={assessment.judul} rows={resultRows} />
        <section className="space-y-3">
          <h2 className="font-semibold">Soal (kunci jawaban tidak ditampilkan)</h2>
          {assessment.soal.map((question, index) => (
            <article key={question.id} className="rounded-xl border bg-white p-4">
              <p className="font-medium">{index + 1}. {question.pertanyaan}</p>
              <ul className="mt-2 list-inside list-disc text-sm text-gray-600">
                {question.opsi.map((option, optionIndex) => <li key={optionIndex}>{option.teks}</li>)}
              </ul>
            </article>
          ))}
          {assessment.soal.length === 0 && <p className="text-sm text-gray-500">Belum ada soal.</p>}
        </section>
    </main>
  );
}
