import { requireStaff } from "@/lib/session";
import { getPengumpulan } from "@/lib/admin";
import PenilaianList from "@/components/PenilaianList";
import prisma from "@/lib/prisma";
import { isModernPrismaId } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export default async function GuruPenilaianPage() {
  const user = await requireStaff(["guru"]);
  if (isModernPrismaId(user.id)) {
    const submissions = await prisma.tugasSubmission.findMany({
      where: { tugas: { guruId: user.id }, submittedAt: { not: null } },
      include: {
        actor: {
          select: {
            nama: true,
            nis: true,
            kelasReferensi: { select: { label: true } },
            kelasSiswa: { select: { kelas: { select: { judul: true } } } },
          },
        },
        tugas: { select: { id: true, judul: true, mapel: { select: { nama: true } } } },
        lampiran: { select: { url: true, judul: true }, take: 1 },
      },
      orderBy: { submittedAt: "desc" },
    });
    const items = submissions.map((submission) => ({
      id: submission.id,
      siswaNama: submission.actor.nama,
      nis: submission.actor.nis || "",
      kelas: [...new Set([
        submission.actor.kelasReferensi?.label,
        ...submission.actor.kelasSiswa.map(({ kelas }) => kelas.judul),
      ].filter((label): label is string => !!label))].join(", ") || "—",
      tugasId: submission.tugas.id,
      tugasJudul: submission.tugas.judul,
      mataPelajaran: submission.tugas.mapel?.nama || "—",
      isiJawaban: submission.jawabanText || "",
      berkasUrl: submission.lampiran[0]?.url || null,
      berkasNama: submission.lampiran[0]?.judul || null,
      dikumpulkanPada: submission.submittedAt?.toISOString() || "",
      nilai: submission.nilai,
    }));
    return (
      <main className="p-6 md:p-8">
        <h1 className="mb-1 text-2xl font-semibold">Penilaian Tugas</h1>
        <p className="mb-6 text-gray-500">Lihat jawaban siswa dan beri nilai 0–100.</p>
        <PenilaianList initialItems={items} />
      </main>
    );
  }
  const items = await getPengumpulan();
  return (
    <main className="p-8">
        <h1 className="mb-1 text-2xl font-semibold">Penilaian Tugas</h1>
        <p className="mb-6 text-gray-500">Lihat jawaban siswa dan beri nilai 0–100.</p>
        <PenilaianList initialItems={items} />
    </main>
  );
}
