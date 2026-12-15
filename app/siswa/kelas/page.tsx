import Link from "next/link";
import prisma from "@/lib/prisma";
import { requireSiswa } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function StudentClassesPage() {
  const student = await requireSiswa();
  if (typeof student.id !== "string") {
    return <main className="p-6">Daftar kelas belum tersedia untuk akun lama ini.</main>;
  }
  const account = await prisma.user.findUniqueOrThrow({
    where: { id: student.id },
    select: { kelasReferensiId: true },
  });
  const classes = await prisma.kelas.findMany({
    where: {
      OR: [
        { siswa: { some: { siswaId: student.id } } },
        ...(account.kelasReferensiId ? [{ kelasReferensiId: account.kelasReferensiId }] : []),
      ],
    },
    include: {
      kelasReferensi: { include: { jurusan: { select: { nama: true } } } },
      _count: { select: { siswa: true, guruMapel: true } },
    },
    orderBy: { judul: "asc" },
  });

  return (
    <main className="space-y-6 p-4 sm:p-6 md:p-8">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:to-gray-900">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Ruang Belajar</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Kelas Saya</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Daftar kelas pembelajaran dan pengajar yang terhubung ke akunmu.</p>
      </header>
      {classes.length ? (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((kelas) => {
            const reference = kelas.kelasReferensi;
            const metadata = reference
              ? [reference.jenjang, reference.tingkat ? `Tingkat ${reference.tingkat}` : null, reference.jurusan?.nama, reference.rombel ? `Rombel ${reference.rombel}` : null].filter(Boolean).join(" · ")
              : "Belum terhubung ke rombel";
            return (
              <article key={kelas.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">{metadata}</p>
                <h2 className="mt-2 text-lg font-semibold">{kelas.judul}</h2>
                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{kelas._count.siswa} siswa · {kelas._count.guruMapel} penugasan Guru/Mapel</p>
                <Link href={`/siswa/kelas/${kelas.id}`} className="mt-4 inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Buka kelas</Link>
              </article>
            );
          })}
        </section>
      ) : (
        <p className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">Belum ada kelas yang terhubung ke akunmu.</p>
      )}
    </main>
  );
}
