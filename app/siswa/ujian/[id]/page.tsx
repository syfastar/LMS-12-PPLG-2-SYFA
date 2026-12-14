import { requireSiswa } from "@/lib/session";
import { getUjianDetail } from "@/lib/queries";
import Topbar from "@/components/Topbar";
import ExamRunner from "@/components/ExamRunner";
import Link from "next/link";
import PrismaExamRunner from "@/components/PrismaExamRunner";
import { getPrismaStudentAssessmentDetail, isModernPrismaId } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

function InfoCard({ title, message }) {
  return (
    <div className="bg-white rounded-xl border p-8 text-center max-w-md mx-auto">
      <p className="font-medium mb-1">{title}</p>
      <p className="text-sm text-gray-500 mb-6">{message}</p>
      <Link
        href="/siswa/ujian"
        className="inline-block bg-brand text-white text-sm px-5 py-2 rounded-lg hover:bg-brand-dark"
      >
        Kembali ke Ujian & Kuis
      </Link>
    </div>
  );
}

export default async function UjianDetailPage(props) {
  const params = await props.params; // Promise sejak Next 15
  const siswa = await requireSiswa();

  if (!siswa) {
    return <div className="p-8">Data siswa tidak ditemukan.</div>;
  }

  if (isModernPrismaId(siswa.id)) {
    const detail = await getPrismaStudentAssessmentDetail(siswa.id, params.id);
    if (!detail) return <div className="p-8">Asesmen tidak ditemukan atau tidak dapat diakses.</div>;
    let content;
    if (detail.sudahDikerjakan) {
      content = (
        <div className="rounded-xl border bg-white p-8 text-center">
          <p className="text-gray-600">Percobaan sudah dikirim.</p>
          {detail.hasil.skor == null
            ? <p className="mt-2 text-sm text-gray-500">Nilai menunggu penilaian esai.</p>
            : <p className="mt-2 text-2xl font-semibold text-brand">Nilai: {detail.hasil.skor}</p>}
        </div>
      );
    } else if (detail.status !== "Tersedia") {
      content = <div className="rounded-xl border bg-white p-8 text-center">{detail.status === "Ditutup" ? "Asesmen sudah ditutup." : "Asesmen belum dipublikasikan."}</div>;
    } else if (detail.soal.length === 0) {
      content = <div className="rounded-xl border bg-white p-8 text-center">Soal belum ditambahkan.</div>;
    } else {
      content = <PrismaExamRunner assessmentId={detail.ujian.id} title={detail.ujian.judul}
        questions={detail.soal} remainingSeconds={detail.remainingSeconds} initialAnswers={detail.jawaban} />;
    }
    return (
      <div>
        <Topbar section="Asesmen" siswa={siswa} />
        <main className="mx-auto max-w-3xl p-6 md:p-8">{content}</main>
      </div>
    );
  }

  const detail = await getUjianDetail(siswa, params.id);
  if (!detail) {
    return <div className="p-8">Ujian tidak ditemukan.</div>;
  }
  const { ujian, status, hasil, soal } = detail;

  let body;
  if (hasil) {
    body = (
      <div className="bg-white rounded-xl border p-8 text-center max-w-md mx-auto">
        <p className="text-gray-500 mb-1">Kamu sudah mengerjakan ujian ini</p>
        <p className="text-4xl font-semibold text-brand mb-2">{hasil.skor}</p>
        <p className="text-sm text-gray-500 mb-6">
          Benar {hasil.jumlahBenar} dari {hasil.jumlahSoal} soal
        </p>
        <Link
          href="/siswa/ujian"
          className="inline-block bg-brand text-white text-sm px-5 py-2 rounded-lg hover:bg-brand-dark"
        >
          Kembali ke Ujian & Kuis
        </Link>
      </div>
    );
  } else if (status !== "Tersedia") {
    body = (
      <InfoCard
        title={ujian.judul}
        message="Ujian ini belum tersedia. Kembali lagi pada tanggalnya."
      />
    );
  } else if (soal.length === 0) {
    body = (
      <InfoCard
        title={ujian.judul}
        message="Soal untuk ujian ini belum ditambahkan oleh guru."
      />
    );
  } else {
    body = (
      <ExamRunner
        ujianId={ujian.id}
        ujian={{ judul: ujian.judul, durasiMenit: ujian.durasiMenit }}
        soal={soal}
      />
    );
  }

  return (
    <div>
      <Topbar section="Exams" siswa={siswa} />
      <div className="p-8 max-w-3xl mx-auto">{body}</div>
    </div>
  );
}
