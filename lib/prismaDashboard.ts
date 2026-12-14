import { Role, StatusAkun } from "@prisma/client";
import prisma from "@/lib/prisma";

type DashboardRole = "admin" | "super_admin" | "kepsek" | "kurikulum" | "guru" | "siswa";

export async function getPrismaDashboard(user: { id: string; role: DashboardRole }) {
  if (user.role === "siswa") {
    const account = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { kelasReferensiId: true },
    });
    const classes = await prisma.kelas.findMany({
      where: {
        OR: [
          { siswa: { some: { siswaId: user.id } } },
          ...(account.kelasReferensiId ? [{ kelasReferensiId: account.kelasReferensiId }] : []),
        ],
      },
      select: { id: true },
    });
    const classIds = classes.map(({ id }) => id);
    const [materi, tugas, asesmen, nilai] = await Promise.all([
      prisma.materi.count({
        where: {
          OR: [
            { kelasTujuan: { some: { kelasId: { in: classIds } } } },
            { siswaAccess: { some: { siswaId: user.id } } },
          ],
        },
      }),
      prisma.tugas.count({
        where: {
          publishedAt: { not: null },
          OR: [
            { kelasTujuan: { some: { kelasId: { in: classIds } } } },
            { siswaAccess: { some: { siswaId: user.id } } },
          ],
        },
      }),
      prisma.asesmen.count({
        where: {
          publishedAt: { not: null },
          OR: [
            { kelasTujuan: { some: { kelasId: { in: classIds } } } },
            { siswaAccess: { some: { siswaId: user.id } } },
          ],
        },
      }),
      prisma.submission.aggregate({
        where: { actorId: user.id, actor: { role: Role.SISWA }, submittedAt: { not: null }, nilaiAkhir: { not: null } },
        _avg: { nilaiAkhir: true },
      }),
    ]);
    return {
      role: user.role,
      cards: [
        { label: "Kelas diikuti", value: classes.length },
        { label: "Materi tersedia", value: materi },
        { label: "Tugas dipublikasikan", value: tugas },
        { label: "Asesmen dipublikasikan", value: asesmen },
        { label: "Rata-rata nilai", value: nilai._avg.nilaiAkhir == null ? "—" : Math.round(nilai._avg.nilaiAkhir * 10) / 10 },
      ],
      links: [],
    };
  }

  const isTeacher = user.role === "guru";
  const contentWhere = isTeacher ? { guruId: user.id } : {};
  const [
    activeUsers,
    classes,
    subjects,
    materi,
    tugas,
    asesmen,
    studentSubmissions,
    academicAverage,
  ] = await Promise.all([
    prisma.user.count({ where: { status: StatusAkun.AKTIF } }),
    isTeacher
      ? prisma.kelasGuruMapel.findMany({ where: { guruId: user.id }, distinct: ["kelasId"], select: { kelasId: true } }).then((rows) => rows.length)
      : prisma.kelas.count(),
    isTeacher
      ? prisma.kelasGuruMapel.findMany({ where: { guruId: user.id }, distinct: ["mapelId"], select: { mapelId: true } }).then((rows) => rows.length)
      : prisma.mapel.count(),
    prisma.materi.count({ where: contentWhere }),
    prisma.tugas.count({ where: contentWhere }),
    prisma.asesmen.count({ where: contentWhere }),
    prisma.submission.count({
      where: {
        ...(isTeacher ? { asesmen: { guruId: user.id } } : {}),
        actor: { role: Role.SISWA },
        submittedAt: { not: null },
      },
    }),
    prisma.submission.aggregate({
      where: {
        ...(isTeacher ? { asesmen: { guruId: user.id } } : {}),
        actor: { role: Role.SISWA },
        submittedAt: { not: null },
        nilaiAkhir: { not: null },
      },
      _avg: { nilaiAkhir: true },
    }),
  ]);

  const adminOrExecutive = ["admin", "super_admin", "kepsek", "kurikulum"].includes(user.role);
  return {
    role: user.role,
    cards: [
      ...(adminOrExecutive ? [{ label: "Akun aktif", value: activeUsers }] : []),
      { label: "Kelas", value: classes },
      { label: "Mata pelajaran", value: subjects },
      { label: "Materi", value: materi },
      { label: "Tugas", value: tugas },
      { label: "Asesmen", value: asesmen },
      { label: "Pengumpulan siswa", value: studentSubmissions },
      { label: "Rata-rata nilai siswa", value: academicAverage._avg.nilaiAkhir == null ? "—" : Math.round(academicAverage._avg.nilaiAkhir * 10) / 10 },
    ],
    links: user.role === "super_admin"
      ? [{ href: "/super-admin/accounts", label: "Kelola Akun" }]
      : [],
  };
}
