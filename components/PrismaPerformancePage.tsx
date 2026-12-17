import { Role, StatusAkun } from "@prisma/client";
import prisma from "@/lib/prisma";
import type { StaffRole } from "@/lib/session";

type PerformanceUser = { id: string; role: StaffRole | "siswa" };

const DAY_MS = 24 * 60 * 60 * 1000;

export default async function PrismaPerformancePage({ user }: { user: PerformanceUser }) {
  const isTeacher = user.role === "guru";
  const isStudent = user.role === "siswa";
  const assignments = isTeacher
    ? await prisma.kelasGuruMapel.findMany({
      where: { guruId: user.id },
      select: { kelasId: true, mapelId: true },
      distinct: ["kelasId", "mapelId"],
    })
    : [];
  const classIds = [...new Set(assignments.map((item) => item.kelasId))];
  const subjectIds = [...new Set(assignments.map((item) => item.mapelId))];
  const classRoster = isTeacher && classIds.length
    ? await prisma.kelas.findMany({
      where: { id: { in: classIds } },
      select: {
        siswa: { select: { siswaId: true } },
        kelasReferensi: { select: { siswa: { select: { id: true } } } },
      },
    })
    : [];
  const studentIds = isTeacher
    ? [...new Set(classRoster.flatMap((kelas) => [
      ...kelas.siswa.map((item) => item.siswaId),
      ...(kelas.kelasReferensi?.siswa.map((item) => item.id) || []),
    ]))]
    : [];
  const teacherStudentIds = isTeacher && studentIds.length
    ? (await prisma.user.findMany({
      where: { id: { in: studentIds }, role: Role.SISWA, status: StatusAkun.AKTIF },
      select: { id: true },
    })).map((student) => student.id)
    : [];

  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Array.from({ length: 14 }, (_, index) => new Date(today - (13 - index) * DAY_MS));
  const endDate = new Date(today + DAY_MS);
  let contentWhere: Record<string, unknown> = {};
  if (isTeacher) {
    contentWhere = { guruId: user.id };
  }
  if (isStudent) {
    contentWhere = { siswaAccess: { some: { siswaId: user.id } } };
  }
  let roleClassCount: Promise<number>;
  if (isStudent) {
    roleClassCount = prisma.kelasSiswa.count({ where: { siswaId: user.id } });
  } else if (isTeacher) {
    roleClassCount = Promise.resolve(classIds.length);
  } else {
    roleClassCount = prisma.kelas.count();
  }
  let roleSubjectCount: Promise<number>;
  if (isStudent) {
    roleSubjectCount = Promise.resolve(0);
  } else if (isTeacher) {
    roleSubjectCount = Promise.resolve(subjectIds.length);
  } else {
    roleSubjectCount = prisma.mapel.count();
  }
  let studentScope: Record<string, unknown> = { status: StatusAkun.AKTIF };
  if (isStudent) {
    studentScope = { id: user.id, status: StatusAkun.AKTIF };
  }
  if (isTeacher) {
    studentScope = { id: { in: teacherStudentIds }, status: StatusAkun.AKTIF };
  }

  const [
    activeStudents,
    activeTeachers,
    activeUsers,
    classCount,
    subjectCount,
    materialCount,
    taskCount,
    assessmentGroups,
    gradedSubmissions,
    taskSubmissions,
    activityRecords,
  ] = await Promise.all([
    prisma.user.count({ where: { ...studentScope, role: Role.SISWA, status: StatusAkun.AKTIF } }),
    isStudent
      ? Promise.resolve(0)
      : isTeacher
        ? Promise.resolve(1)
        : prisma.user.count({ where: { role: Role.GURU, status: StatusAkun.AKTIF } }),
    isStudent
      ? Promise.resolve(1)
      : isTeacher
        ? Promise.resolve(teacherStudentIds.length + 1)
        : prisma.user.count({ where: { role: { in: [Role.SISWA, Role.GURU] }, status: StatusAkun.AKTIF } }),
    roleClassCount,
    roleSubjectCount,
    prisma.materi.count({ where: contentWhere }),
    prisma.tugas.count({ where: contentWhere }),
    prisma.asesmen.groupBy({
      by: ["tipe"],
      where: contentWhere,
      _count: { _all: true },
    }),
    prisma.submission.findMany({
      where: {
        actor: { role: Role.SISWA },
        submittedAt: { not: null },
        nilaiAkhir: { not: null },
        ...(isStudent ? { actorId: user.id } : {}),
        ...(isTeacher ? { asesmen: { guruId: user.id } } : {}),
      },
      select: { nilaiAkhir: true },
    }),
    prisma.tugasSubmission.count({
      where: {
        actor: { role: Role.SISWA },
        submittedAt: { not: null },
        ...(isStudent ? { actorId: user.id } : {}),
        ...(isTeacher ? { tugas: { guruId: user.id } } : {}),
      },
    }),
    prisma.loginAktivitas.findMany({
      where: {
        tanggal: { gte: days[0], lt: endDate },
        ...(isStudent ? { userId: user.id } : {}),
        ...(isTeacher ? { userId: { in: teacherStudentIds } } : {}),
      },
      select: { tanggal: true, user: { select: { role: true } } },
    }),
  ]);

  const scores = gradedSubmissions.map((item) => item.nilaiAkhir || 0);
  const average = scores.length
    ? Math.round((scores.reduce((total, score) => total + score, 0) / scores.length) * 10) / 10
    : null;
  const quizCount = assessmentGroups.find((group) => group.tipe === "KUIS")?._count._all || 0;
  const examCount = assessmentGroups.find((group) => group.tipe === "UJIAN")?._count._all || 0;
  const assessmentCount = quizCount + examCount;
  const activityByDate = new Map<string, number>();
  for (const date of days) activityByDate.set(date.toISOString().slice(0, 10), 0);
  for (const activity of activityRecords) {
    if (activity.user.role !== Role.SISWA && activity.user.role !== Role.GURU) continue;
    const key = activity.tanggal.toISOString().slice(0, 10);
    activityByDate.set(key, (activityByDate.get(key) || 0) + 1);
  }
  const activity = days.map((date) => ({
    label: date.toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", timeZone: "UTC" }),
    value: activityByDate.get(date.toISOString().slice(0, 10)) || 0,
  }));
  const maxActivity = Math.max(...activity.map((item) => item.value), 1);
  const activityPoints = activity.map((item, index) => {
    const x = 42 + (index * 638) / (activity.length - 1);
    const y = 158 - (item.value / maxActivity) * 118;
    return `${x},${y}`;
  }).join(" ");
  const averageLabel = average === null ? "—" : average.toFixed(1);
  const scoreBands = [
    { label: "0–59", count: scores.filter((score) => score < 60).length, color: "bg-red-500" },
    { label: "60–74", count: scores.filter((score) => score >= 60 && score < 75).length, color: "bg-amber-500" },
    { label: "75–89", count: scores.filter((score) => score >= 75 && score < 90).length, color: "bg-sky-500" },
    { label: "90–100", count: scores.filter((score) => score >= 90).length, color: "bg-emerald-500" },
  ];
  const highestBand = Math.max(...scoreBands.map((band) => band.count), 1);
  const quizPercentage = assessmentCount ? (quizCount / assessmentCount) * 100 : 0;
  const taskScale = Math.max(taskCount, taskSubmissions, 1);
  const distribution = [
    { label: "Siswa aktif", value: activeStudents },
    { label: "Guru aktif", value: activeTeachers },
    { label: "Kelas", value: classCount },
    { label: "Asesmen", value: assessmentCount },
    { label: "Tugas", value: taskCount },
    { label: "Materi", value: materialCount },
  ];
  const highestDistribution = Math.max(...distribution.map((item) => item.value), 1);

  return (
    <main className="space-y-6 p-4 sm:p-6 md:p-8 dark:text-gray-100">
      <header className="flex flex-col gap-3 border-b border-gray-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-gray-700">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Analitik LMS</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Performa Akademik & Data</h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            {isStudent
              ? "Ringkasan nilai, tugas, dan aktivitas belajar akunmu."
              : isTeacher
                ? "Ringkasan kelas dan konten yang kamu ajar."
                : "Ringkasan aktivitas belajar dan penggunaan sistem."}
          </p>
        </div>
        <span className="w-fit rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">Aktivitas 14 hari terakhir</span>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-brand/20 bg-gradient-to-br from-brand-light/70 to-white p-5 dark:to-gray-900">
          <p className="text-sm text-gray-600 dark:text-gray-300">Rata-rata nilai siswa</p>
          <p className="mt-3 text-4xl font-bold tracking-tight">{averageLabel}</p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{scores.length} asesmen sudah dinilai</p>
        </article>
        {[
          { label: "Asesmen", value: assessmentCount, hint: `${quizCount} kuis · ${examCount} ujian` },
          { label: "Tugas dibuat", value: taskCount, hint: `${taskSubmissions} pengumpulan siswa` },
          { label: "Siswa aktif", value: activeStudents, hint: `${activeUsers} pengguna dalam cakupan` },
        ].map((card) => (
          <article key={card.label} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <p className="text-sm text-gray-500 dark:text-gray-400">{card.label}</p>
            <p className="mt-3 text-3xl font-bold tracking-tight">{card.value}</p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{card.hint}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="mb-4">
            <h2 className="font-semibold">Aktivitas pengguna per hari</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Jumlah siswa dan guru yang login setiap hari.</p>
          </div>
          <div className="overflow-x-auto">
            <svg viewBox="0 0 700 205" role="img" aria-label="Grafik aktivitas pengguna selama 14 hari" className="h-56 min-w-[620px] w-full">
              {[40, 79, 118, 158].map((y, index) => (
                <g key={y}>
                  <line x1="42" x2="680" y1={y} y2={y} stroke="currentColor" className="text-gray-200 dark:text-gray-700" strokeDasharray={index ? "4 5" : undefined} />
                  <text x="8" y={y + 4} fontSize="10" fill="currentColor" className="text-gray-500 dark:text-gray-400">{Math.round((maxActivity * (158 - y)) / 118)}</text>
                </g>
              ))}
              <polygon points={`42,158 ${activityPoints} 680,158`} fill="rgb(22 160 133 / 0.12)" />
              <polyline points={activityPoints} fill="none" stroke="#16a085" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {activity.map((item, index) => {
                const x = 42 + (index * 638) / (activity.length - 1);
                const y = 158 - (item.value / maxActivity) * 118;
                return (
                  <g key={item.label}>
                    <circle cx={x} cy={y} r="4" fill="white" stroke="#16a085" strokeWidth="2" />
                    {index % 2 === 0 && <text x={x} y="187" textAnchor="middle" fontSize="9" fill="currentColor" className="text-gray-500 dark:text-gray-400">{item.label}</text>}
                  </g>
                );
              })}
            </svg>
          </div>
          {activity.every((item) => item.value === 0) && (
            <p className="mt-1 text-center text-xs text-gray-500 dark:text-gray-400">Belum ada aktivitas pada periode ini. Grafik akan terisi saat pengguna mulai login.</p>
          )}
        </article>

        <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h2 className="font-semibold">Komposisi asesmen</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Perbandingan kuis dan ujian.</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-8">
            <div
              className="flex h-40 w-40 items-center justify-center rounded-full"
              style={{ background: assessmentCount ? `conic-gradient(#16a085 0 ${quizPercentage}%, #6366f1 ${quizPercentage}% 100%)` : "conic-gradient(#e5e7eb 0 100%)" }}
              role="img"
              aria-label={`${quizCount} kuis dan ${examCount} ujian`}
            >
              <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white dark:bg-gray-800">
                <span className="text-2xl font-bold">{assessmentCount}</span>
                <span className="text-xs text-gray-500 dark:text-gray-400">asesmen</span>
              </div>
            </div>
            <div className="space-y-4 text-sm">
              <p><span className="mr-2 inline-block h-3 w-3 rounded-sm bg-brand" />Kuis <strong className="ml-3">{quizCount}</strong></p>
              <p><span className="mr-2 inline-block h-3 w-3 rounded-sm bg-indigo-500" />Ujian online <strong className="ml-3">{examCount}</strong></p>
            </div>
          </div>
          {assessmentCount === 0 && <p className="mt-3 text-center text-xs text-gray-500 dark:text-gray-400">Belum ada asesmen dalam cakupan ini.</p>}
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h2 className="font-semibold">Tugas dibuat vs dikumpulkan</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Data seluruh tugas dalam cakupan akun.</p>
          <div className="mt-6 space-y-5">
            {[
              { label: "Tugas dibuat", value: taskCount, color: "bg-indigo-500" },
              { label: "Dikumpulkan siswa", value: taskSubmissions, color: "bg-brand" },
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-2 flex justify-between text-sm"><span>{item.label}</span><strong>{item.value}</strong></div>
                <div className="h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${(item.value / taskScale) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h2 className="font-semibold">Sebaran nilai siswa</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Nilai dari asesmen yang sudah dinilai.</p>
          <div className="mt-5 space-y-4">
            {scoreBands.map((band) => (
              <div key={band.label}>
                <div className="mb-1.5 flex justify-between text-sm"><span>{band.label}</span><span className="text-gray-500 dark:text-gray-400">{band.count}</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                  <div className={`h-full rounded-full ${band.color}`} style={{ width: `${(band.count / highestBand) * 100}%` }} />
                </div>
              </div>
            ))}
            {!scores.length && <p className="text-xs text-gray-500 dark:text-gray-400">Belum ada nilai untuk divisualisasikan.</p>}
          </div>
        </article>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="mb-5">
          <h2 className="font-semibold">Distribusi data</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Ringkasan data yang tersimpan dalam cakupan akun.</p>
        </div>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
          {distribution.map((item) => (
            <div key={item.label}>
              <div className="mb-2 flex justify-between text-sm"><span>{item.label}</span><strong>{item.value}</strong></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                <div className="h-full rounded-full bg-indigo-500" style={{ width: `${(item.value / highestDistribution) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
