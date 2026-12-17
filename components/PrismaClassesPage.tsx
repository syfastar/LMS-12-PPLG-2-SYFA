import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/session";
import PrismaClassManager from "@/components/PrismaClassManager";
import PrismaRombelManager from "@/components/PrismaRombelManager";
import PrismaMajorsManager from "@/components/PrismaMajorsManager";
import PrismaCreateClassesManager from "@/components/PrismaCreateClassesManager";
import { buildClassReferenceLabel, isValidClassGrade } from "@/lib/schoolStructureShared";

type StructureView = "kelas" | "rombel" | "jurusan" | "buat-kelas";

export default async function PrismaClassesPage({
  role,
  view = "kelas",
}: {
  role: "admin" | "super_admin";
  view?: StructureView;
}) {
  const user = await requireStaff([role]);
  if (typeof user.id !== "string") {
    return <main className="p-8">Pengelolaan struktur hanya tersedia untuk akun Lumina.</main>;
  }
  const basePath = role === "super_admin" ? "/super-admin" : "/admin";

  if (view === "kelas") {
    const classes = await prisma.kelas.findMany({
      include: {
        kelasReferensi: {
          select: {
            label: true,
            jenjang: true,
            tingkat: true,
            rombel: true,
            jurusan: { select: { nama: true } },
          },
        },
        _count: { select: { siswa: true, guruMapel: true, pengumuman: true, asesmenKelas: true, materiKelas: true, tugasKelas: true } },
      },
      orderBy: { judul: "asc" },
    });
    return <PrismaClassManager basePath={basePath} initialClasses={classes.map((item) => ({
      id: item.id,
      judul: item.judul,
      deskripsi: item.deskripsi,
      jenjang: item.kelasReferensi?.jenjang || null,
      jurusan: item.kelasReferensi?.jurusan?.nama || null,
      rombel: item.kelasReferensi?.rombel || null,
      tingkat: item.kelasReferensi?.tingkat || null,
      referenceLabel: item.kelasReferensi?.label || null,
      students: item._count.siswa,
      assignments: item._count.guruMapel,
      usageCount: Object.values(item._count).reduce((total, count) => total + count, 0),
    }))} />;
  }

  if (view === "rombel") {
    const [references, majors, unassignedReferences] = await Promise.all([
      prisma.kelasReferensi.findMany({
        include: {
          jurusan: { select: { id: true, nama: true } },
          kelas: { select: { id: true, judul: true } },
          _count: { select: { siswa: true } },
        },
        orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
      }),
      prisma.jurusan.findMany({ select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
      prisma.kelasReferensi.findMany({
        where: { kelas: { is: null } },
        include: { jurusan: { select: { nama: true } }, _count: { select: { siswa: true } } },
        orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
      }),
    ]);
    const validUnassigned = unassignedReferences.filter((item): item is typeof item & { tingkat: number; rombel: string } =>
      item.tingkat !== null && !!item.rombel && isValidClassGrade(item.jenjang, item.tingkat),
    );
    return (
      <main className="space-y-5 p-4 sm:p-6 md:p-8">
        <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:to-gray-900">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Manajemen Sekolah</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Kelas &amp; Rombel</h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Kelola jurusan, rombongan belajar, lalu buat kelas pembelajaran dan sinkronkan siswanya.</p>
          <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Bagian Kelas dan Rombel">
            <a href="#jurusan" className="rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600">Jurusan</a>
            <a href="#rombel" className="rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600">Rombel</a>
            <a href="#buat-kelas" className="rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600">Buat kelas pembelajaran</a>
          </nav>
        </header>
        <PrismaMajorsManager initialMajors={majors.map((item) => ({
          id: item.id,
          nama: item.nama,
          rombelCount: references.filter((reference) => reference.jurusanId === item.id).length,
        }))} />
        <PrismaRombelManager
          basePath={basePath}
          majors={majors}
          initialReferences={references.map((item) => ({
            id: item.id,
            label: item.tingkat !== null && item.rombel
              ? buildClassReferenceLabel({
                  jenjang: item.jenjang,
                  jurusanId: item.jurusanId,
                  tingkat: item.tingkat,
                  rombel: item.rombel,
                }, item.jurusan?.nama || null)
              : item.label,
            jenjang: item.jenjang,
            tingkat: item.tingkat,
            rombel: item.rombel,
            jurusanId: item.jurusanId,
            jurusan: item.jurusan?.nama || null,
            kelas: item.kelas,
            students: item._count.siswa,
          }))}
        />
        <PrismaCreateClassesManager
          basePath={basePath}
          invalidCount={unassignedReferences.length - validUnassigned.length}
          initialRombels={validUnassigned.map((item) => ({
            id: item.id,
            label: buildClassReferenceLabel({
              jenjang: item.jenjang,
              jurusanId: item.jurusanId,
              tingkat: item.tingkat,
              rombel: item.rombel,
            }, item.jurusan?.nama || null),
            jenjang: item.jenjang,
            tingkat: item.tingkat,
            rombel: item.rombel,
            jurusan: item.jurusan?.nama || null,
            students: item._count.siswa,
          }))}
        />
      </main>
    );
  }

  if (view === "jurusan") {
    const majors = await prisma.jurusan.findMany({
      include: { _count: { select: { kelasReferensi: true } } },
      orderBy: { nama: "asc" },
    });
    return <PrismaMajorsManager initialMajors={majors.map((item) => ({
      id: item.id,
      nama: item.nama,
      rombelCount: item._count.kelasReferensi,
    }))} />;
  }

  const references = await prisma.kelasReferensi.findMany({
    where: { kelas: { is: null } },
    include: { jurusan: { select: { nama: true } }, _count: { select: { siswa: true } } },
    orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
  });
  return <PrismaCreateClassesManager
    basePath={basePath}
    initialRombels={references.map((item) => ({
      id: item.id,
      label: item.label,
      jenjang: item.jenjang,
      tingkat: item.tingkat,
      rombel: item.rombel,
      jurusan: item.jurusan?.nama || null,
      students: item._count.siswa,
    }))}
  />;
}
