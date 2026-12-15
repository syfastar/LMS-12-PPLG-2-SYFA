import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/session";
import PrismaClassManager from "@/components/PrismaClassManager";
import PrismaRombelManager from "@/components/PrismaRombelManager";
import PrismaMajorsManager from "@/components/PrismaMajorsManager";
import PrismaCreateClassesManager from "@/components/PrismaCreateClassesManager";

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
    const [references, majors] = await Promise.all([
      prisma.kelasReferensi.findMany({
        include: {
          jurusan: { select: { id: true, nama: true } },
          kelas: { select: { id: true, judul: true } },
          _count: { select: { siswa: true } },
        },
        orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
      }),
      prisma.jurusan.findMany({ select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    ]);
    return <PrismaRombelManager
      basePath={basePath}
      majors={majors}
      initialReferences={references.map((item) => ({
        id: item.id,
        label: item.label,
        jenjang: item.jenjang,
        tingkat: item.tingkat,
        rombel: item.rombel,
        jurusanId: item.jurusanId,
        jurusan: item.jurusan?.nama || null,
        kelas: item.kelas,
        students: item._count.siswa,
      }))}
    />;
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
