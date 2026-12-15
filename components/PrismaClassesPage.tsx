import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/session";
import PrismaClassManager from "@/components/PrismaClassManager";

export default async function PrismaClassesPage({ role }: { role: "admin" | "super_admin" }) {
  const user = await requireStaff([role]);
  if (typeof user.id !== "string") {
    return <main className="p-8">Pengelolaan struktur hanya tersedia untuk akun Lumina.</main>;
  }
  const [classes, references, subjects, teachers, majors] = await Promise.all([
    prisma.kelas.findMany({
      include: { kelasReferensi: { select: { label: true } }, _count: { select: { siswa: true, guruMapel: true } } },
      orderBy: { judul: "asc" },
    }),
    prisma.kelasReferensi.findMany({
      include: { jurusan: { select: { nama: true } }, kelas: { select: { id: true, judul: true } } },
      orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
    }),
    prisma.mapel.findMany({ orderBy: { nama: "asc" } }),
    prisma.user.findMany({ where: { role: "GURU", status: "AKTIF" }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    prisma.jurusan.findMany({ orderBy: { nama: "asc" } }),
  ]);
  return (
    <main className="p-6 md:p-8">
      <h1 className="mb-1 text-2xl font-semibold">Kelas & Rombel</h1>
      <p className="mb-6 text-gray-500">Kelola struktur jurusan, tingkat, rombel, ruang kelas, mapel, dan penugasan Guru.</p>
      <PrismaClassManager initialData={{
        classes: classes.map((item) => ({
          id: item.id, judul: item.judul, label: item.kelasReferensi?.label || "Belum dipetakan",
          siswa: item._count.siswa, assignments: item._count.guruMapel,
        })),
        references: references.map((item) => ({
          id: item.id, label: item.label, jenjang: item.jenjang, tingkat: item.tingkat,
          rombel: item.rombel, jurusan: item.jurusan?.nama || "—", kelas: item.kelas?.judul || "—",
          kelasId: item.kelas?.id || null,
        })),
        subjects,
        teachers,
        majors,
      }} />
    </main>
  );
}
