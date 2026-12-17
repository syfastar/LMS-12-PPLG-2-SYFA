import { notFound, redirect } from "next/navigation";
import { Role, StatusAkun } from "@prisma/client";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { getSessionUser, homePathFor } from "@/lib/session";
import { buildClassAccessWhere } from "@/lib/classAccess";
import PrismaClassActivity, { type ClassActivity } from "@/components/PrismaClassActivity";
import PrismaClassManagement from "@/components/PrismaClassManagement";

export default async function PrismaClassDetailPage({ classId }: { classId: string }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (typeof user.id !== "string") redirect(homePathFor(user));
  if (!["admin", "super_admin", "kepsek", "kurikulum", "guru", "siswa"].includes(user.role)) {
    redirect(homePathFor(user));
  }

  let studentReferenceId: string | null = null;
  if (user.role === "siswa") {
    const student = await prisma.user.findUnique({
      where: { id: user.id },
      select: { kelasReferensiId: true },
    });
    studentReferenceId = student?.kelasReferensiId || null;
  }

  const canManageClass = user.role === "admin" || user.role === "super_admin";
  const canManageContent = user.role === "guru";
  const canViewActivities = canManageContent ||
    user.role === "kepsek" || user.role === "kurikulum" || user.role === "siswa";
  const studentFilter = user.role === "siswa"
    ? { role: Role.SISWA, status: StatusAkun.AKTIF }
    : { role: Role.SISWA };
  const kelas = await prisma.kelas.findFirst({
    where: buildClassAccessWhere({ classId, userId: user.id, role: user.role, studentReferenceId }),
    include: {
      kelasReferensi: {
        include: {
          jurusan: { select: { nama: true } },
          siswa: {
            where: studentFilter,
            select: { id: true, nama: true, nis: true, status: true },
          },
        },
      },
      siswa: {
        where: { siswa: studentFilter },
        include: { siswa: { select: { id: true, nama: true, nis: true, status: true } } },
        orderBy: { joinedAt: "asc" },
      },
      guruMapel: {
        include: {
          guru: { select: { id: true, nama: true } },
          mapel: { select: { id: true, nama: true } },
        },
        orderBy: [{ guru: { nama: "asc" } }, { mapel: { nama: "asc" } }],
      },
    },
  });
  if (!kelas) notFound();

  const linkedStudentIds = new Set(kelas.siswa.map(({ siswa }) => siswa.id));
  const students = new Map(kelas.siswa.map(({ siswa }) => [siswa.id, siswa]));
  for (const student of kelas.kelasReferensi?.siswa || []) students.set(student.id, student);
  const unlinkedStudents = (kelas.kelasReferensi?.siswa || []).filter((student) => !linkedStudentIds.has(student.id)).length;
  const roster = [...students.values()]
    .map((student) => ({
      name: student.nama,
      nis: user.role === "siswa" ? null : student.nis,
      status: student.status,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
  const reference = kelas.kelasReferensi;
  const basePath = user.role === "super_admin" ? "/super-admin" : `/${user.role}`;
  const activities: ClassActivity[] = [];

  if (canViewActivities) {
    const [posts, materials, tasks, assessments] = await Promise.all([
      prisma.pengumuman.findMany({
        where: { kelasId: kelas.id },
        include: { author: { select: { nama: true } }, lampiran: { select: { url: true }, take: 1 } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.materiKelas.findMany({
        where: { kelasId: kelas.id },
        include: { materi: { include: { guru: { select: { nama: true } }, mapel: { select: { nama: true } } } } },
        orderBy: { materi: { createdAt: "desc" } },
        take: 20,
      }),
      prisma.tugasKelas.findMany({
        where: {
          kelasId: kelas.id,
          ...(user.role === "siswa" ? { tugas: { publishedAt: { not: null } } } : {}),
        },
        include: { tugas: { include: { guru: { select: { nama: true } }, mapel: { select: { nama: true } }, lampiran: { select: { url: true, judul: true }, take: 1 } } } },
        orderBy: { tugas: { createdAt: "desc" } },
        take: 20,
      }),
      prisma.asesmenKelas.findMany({
        where: {
          kelasId: kelas.id,
          ...(user.role === "siswa" ? { asesmen: { publishedAt: { not: null } } } : {}),
        },
        include: { asesmen: { include: { guru: { select: { nama: true } }, mapel: { select: { nama: true } } } } },
        orderBy: { asesmen: { createdAt: "desc" } },
        take: 20,
      }),
    ]);
    for (const post of posts) {
      activities.push({
        id: post.id,
        type: "pengumuman",
        title: "Pengumuman kelas",
        content: post.isi,
        subject: null,
        author: post.author.nama,
        createdAt: post.createdAt.toISOString(),
        deadline: null,
        href: null,
        fileUrl: post.lampiran[0]?.url || null,
      });
    }
    for (const item of materials) {
      activities.push({
        id: item.materi.id,
        type: "materi",
        title: item.materi.judul,
        content: item.materi.deskripsi,
        subject: item.materi.mapel?.nama || null,
        author: item.materi.guru.nama,
        createdAt: item.materi.createdAt.toISOString(),
        deadline: null,
        href: null,
        fileUrl: item.materi.url,
      });
    }
    for (const item of tasks) {
      activities.push({
        id: item.tugas.id,
        type: "tugas",
        title: item.tugas.judul,
        content: item.tugas.isi,
        subject: item.tugas.mapel?.nama || null,
        author: item.tugas.guru.nama,
        createdAt: item.tugas.createdAt.toISOString(),
        deadline: item.tugas.deadlineAt?.toISOString() || null,
        href: user.role === "siswa" ? "/siswa/tugas" : user.role === "admin" ? null : `${basePath}/tugas/${item.tugas.id}`,
        fileUrl: item.tugas.lampiran[0]?.url || null,
      });
    }
    for (const item of assessments) {
      activities.push({
        id: item.asesmen.id,
        type: "asesmen",
        title: item.asesmen.judul,
        content: item.asesmen.deskripsi,
        subject: item.asesmen.mapel?.nama || null,
        author: item.asesmen.guru.nama,
        createdAt: item.asesmen.createdAt.toISOString(),
        deadline: item.asesmen.deadlineAt?.toISOString() || null,
        href: user.role === "siswa" ? `/siswa/ujian/${item.asesmen.id}` : user.role === "admin" ? null : `${basePath}/asesmen/${item.asesmen.id}`,
        fileUrl: null,
      });
    }
    activities.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const metadata = reference
    ? [reference.jenjang, reference.tingkat ? `Tingkat ${reference.tingkat}` : null, reference.jurusan?.nama, reference.rombel ? `Rombel ${reference.rombel}` : null]
      .filter(Boolean)
      .join(" · ")
    : "Belum terhubung ke rombel";
  const assignments = kelas.guruMapel.map((item) => ({
    id: item.id,
    teacher: item.guru.nama,
    subject: item.mapel.nama,
  }));
  const [teachers, subjects] = canManageClass
    ? await Promise.all([
        prisma.user.findMany({ where: { role: Role.GURU, status: StatusAkun.AKTIF }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
        prisma.mapel.findMany({ select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
      ])
    : [[], []];
  const teacherAssignments = canManageContent
    ? await prisma.kelasGuruMapel.findMany({
        where: { guruId: user.id },
        select: {
          kelasId: true,
          mapelId: true,
          kelas: { select: { judul: true } },
          mapel: { select: { nama: true } },
        },
        orderBy: [{ kelas: { judul: "asc" } }, { mapel: { nama: "asc" } }],
      })
    : [];
  const contentClasses = teacherAssignments.map((item) => ({
    id: item.kelasId,
    label: item.kelas.judul,
  })).filter((item, index, values) => values.findIndex((candidate) => candidate.id === item.id) === index);
  const contentSubjects = teacherAssignments.map((item) => ({
    id: item.mapelId,
    label: item.mapel.nama,
  })).filter((item, index, values) => values.findIndex((candidate) => candidate.id === item.id) === index);
  const contentAssignments = teacherAssignments.map(({ kelasId, mapelId }) => ({ kelasId, mapelId }));

  return (
    <main className="space-y-6 p-4 sm:p-6 md:p-8">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:to-gray-900">
        <Link href={`${basePath}/kelas`} className="text-sm font-medium text-brand hover:underline">← Kembali ke daftar kelas</Link>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-brand">Detail Kelas</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{kelas.judul}</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{metadata}</p>
        {kelas.deskripsi && <p className="mt-4 max-w-3xl whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-200">{kelas.deskripsi}</p>}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-white/80 p-4 dark:bg-gray-800/80"><p className="text-sm text-gray-500 dark:text-gray-400">Siswa</p><p className="mt-1 text-2xl font-semibold">{roster.length}</p></div>
          <div className="rounded-xl bg-white/80 p-4 dark:bg-gray-800/80"><p className="text-sm text-gray-500 dark:text-gray-400">Guru</p><p className="mt-1 text-2xl font-semibold">{new Set(assignments.map((item) => item.teacher)).size}</p></div>
          <div className="rounded-xl bg-white/80 p-4 dark:bg-gray-800/80"><p className="text-sm text-gray-500 dark:text-gray-400">Mata Pelajaran</p><p className="mt-1 text-2xl font-semibold">{new Set(assignments.map((item) => item.subject)).size}</p></div>
        </div>
        {assignments.length > 0 && (
          <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
            {assignments.map((item) => `${item.teacher} · ${item.subject}`).join("  |  ")}
          </p>
        )}
      </header>

      <PrismaClassManagement
        classId={kelas.id}
        title={kelas.judul}
        description={kelas.deskripsi}
        students={roster}
        assignments={assignments}
        teachers={teachers}
        subjects={subjects}
        contentClasses={contentClasses}
        contentSubjects={contentSubjects}
        contentAssignments={contentAssignments}
        canManageClass={canManageClass}
        canManageContent={canManageContent}
        unlinkedStudents={unlinkedStudents}
      />

      {canViewActivities ? (
        <PrismaClassActivity activities={activities} />
      ) : (
        <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
          Admin mengelola struktur kelas dan akun, bukan materi, tugas, atau asesmen.
        </p>
      )}
    </main>
  );
}
