import { notFound, redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { requireStaff } from "@/lib/session";
import prisma from "@/lib/prisma";
import Topbar from "@/components/Topbar";
import PrismaExamRunner from "@/components/PrismaExamRunner";
import { getPrismaStaffAssessmentDetail } from "@/lib/prismaLearning";
import AssessmentResultsExport, { type AssessmentResultRow } from "@/components/AssessmentResultsExport";
import AssessmentPackageExport, { type AssessmentPackage } from "@/components/AssessmentPackageExport";
import { canManageLearningContent } from "@/lib/permissions";

export default async function StaffAssessmentDetailPage({ id }: { id: string }) {
  const user = await requireStaff();
  const portal = user.role === "super_admin" ? "/super-admin" : `/${user.role}`;
  if (typeof user.id !== "string") redirect(`${portal}/asesmen`);
  const canAttempt = user.role === "admin" || user.role === "super_admin";
  if (!canAttempt && !["guru", "kepsek", "kurikulum"].includes(user.role)) notFound();

  if (canAttempt) {
    const detail = await getPrismaStaffAssessmentDetail(user.id, user.role, id);
    if (!detail) notFound();
    let content;
    if (detail.sudahDikerjakan) {
      content = (
        <section className="rounded-xl border bg-white p-8 text-center">
          <h1 className="text-xl font-semibold">Percobaan akun {user.role === "super_admin" ? "Super Admin" : "Admin"} sudah dikirim</h1>
          {detail.hasil.skor == null
            ? <p className="mt-2 text-gray-600">Nilai menunggu penilaian esai.</p>
            : <p className="mt-2 text-2xl font-semibold text-brand">Nilai: {detail.hasil.skor}</p>}
          <p className="mt-2 text-sm text-gray-500">Percobaan staf tidak dihitung dalam nilai Siswa.</p>
        </section>
      );
    } else if (detail.status !== "Tersedia") {
      content = <section className="rounded-xl border bg-white p-8 text-center">{detail.status === "Ditutup" ? "Asesmen sudah ditutup." : "Asesmen belum dipublikasikan."}</section>;
    } else if (detail.soal.length === 0) {
      content = <section className="rounded-xl border bg-white p-8 text-center">Soal belum ditambahkan.</section>;
    } else {
      const apiPortal = user.role === "super_admin" ? "/api/super-admin" : "/api/admin";
      content = <PrismaExamRunner assessmentId={detail.ujian.id} title={detail.ujian.judul}
        questions={detail.soal} remainingSeconds={detail.remainingSeconds}
        initialAnswers={detail.jawaban}
        draftUrl={`${apiPortal}/asesmen/${detail.ujian.id}/draft`}
        submitUrl={`${apiPortal}/asesmen/${detail.ujian.id}/submit`} />;
    }
    return (
      <div>
        <Topbar section="Mode Mengerjakan" siswa={user} roleLabel={user.role.replace("_", " ")} />
        <main className="mx-auto max-w-3xl p-6 md:p-8">{content}</main>
      </div>
    );
  }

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
            select: canManageLearningContent(user.role) ? { teks: true, isBenar: true } : { teks: true },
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
  return (
    <div>
      <Topbar section="Detail Asesmen" siswa={user} roleLabel={user.role.replace("_", " ")} />
      <main className="mx-auto max-w-4xl space-y-5 p-6 md:p-8">
        <section className="rounded-xl border bg-white p-5">
          <h1 className="text-2xl font-semibold">{assessment.judul}</h1>
          <p className="mt-2 text-sm text-gray-600">
            {assessment.tipe} · {assessment.mapel?.nama || "—"} · Guru: {assessment.guru.nama}
          </p>
          <p className="mt-1 text-sm text-gray-600">Kelas: {assessment.kelasTujuan.map(({ kelas }) => kelas.judul).join(", ") || "Tidak ditentukan"}</p>
          <p className="mt-1 text-sm text-gray-600">Status: {assessment.status}</p>
        </section>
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
    </div>
  );
}
