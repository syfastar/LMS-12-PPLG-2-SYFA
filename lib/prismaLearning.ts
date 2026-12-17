import { Role, StatusAsesmen } from "@prisma/client";
import prisma from "@/lib/prisma";

function parseAnswerDraft(value: string | null): Record<string, number | number[] | string> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, answer]) =>
      typeof answer === "string" ||
      typeof answer === "number" ||
      (Array.isArray(answer) && answer.every((item) => typeof item === "number")),
    )) as Record<string, number | number[] | string>;
  } catch {
    return {};
  }
}

export async function getStudentClassIds(userId: string) {
  const [memberships, account] = await Promise.all([
    prisma.kelasSiswa.findMany({ where: { siswaId: userId }, select: { kelasId: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { kelasReferensiId: true } }),
  ]);
  const ids = new Set(memberships.map(({ kelasId }) => kelasId));
  if (account.kelasReferensiId) {
    const referencedClass = await prisma.kelas.findUnique({
      where: { kelasReferensiId: account.kelasReferensiId },
      select: { id: true },
    });
    if (referencedClass) ids.add(referencedClass.id);
  }
  return [...ids];
}

function isPrismaNotFound(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2025");
}

export async function getPrismaStudentMaterials(userId: string) {
  const classIds = await getStudentClassIds(userId);
  const rows = await prisma.materi.findMany({
    where: {
      OR: [
        { kelasTujuan: { some: { kelasId: { in: classIds } } } },
        { siswaAccess: { some: { siswaId: userId } } },
      ],
    },
    include: {
      mapel: { select: { nama: true } },
      kelasTujuan: { include: { kelas: { select: { judul: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => ({
    id: row.id,
    judul: row.judul,
    mataPelajaran: row.mapel?.nama || "—",
    kelas: row.kelasTujuan.map(({ kelas }) => kelas.judul).join(", ") || "Akses khusus",
    ukuranFile: row.tipe === "LINK" ? "Tautan" : "File",
    fileUrl: row.url,
    tanggalUpload: row.createdAt.toISOString(),
  }));
}

export async function getPrismaStudentTasks(userId: string) {
  const classIds = await getStudentClassIds(userId);
  const rows = await prisma.tugas.findMany({
    where: {
      publishedAt: { lte: new Date() },
      OR: [
        { kelasTujuan: { some: { kelasId: { in: classIds } } } },
        { siswaAccess: { some: { siswaId: userId } } },
      ],
    },
    include: {
      mapel: { select: { nama: true } },
      submission: { where: { actorId: userId }, select: { status: true, nilai: true } },
      lampiran: { select: { url: true, judul: true }, take: 1 },
    },
    orderBy: { deadlineAt: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    judul: row.judul,
    mataPelajaran: row.mapel?.nama || "—",
    deskripsi: row.isi || "",
    deadline: (row.deadlineAt || (row.publishedAt && row.deadlineDurationMinutes
      ? new Date(row.publishedAt.getTime() + row.deadlineDurationMinutes * 60_000)
      : null))?.toISOString() || null,
    status: row.submission[0]?.status || "Belum Dikumpulkan",
    nilai: row.submission[0]?.nilai ?? null,
    fileUrl: row.lampiran[0]?.url || null,
    fileName: row.lampiran[0]?.judul || null,
  }));
}

export async function submitPrismaTask(userId: string, taskId: string, answer: unknown) {
  const text = typeof answer === "string" ? answer.trim() : "";
  if (!text || text.length > 20000) return { error: "Jawaban wajib diisi (maksimal 20.000 karakter).", statusCode: 400 };

  const classIds = await getStudentClassIds(userId);
  const task = await prisma.tugas.findFirst({
    where: {
      id: taskId,
      publishedAt: { lte: new Date() },
      OR: [
        { kelasTujuan: { some: { kelasId: { in: classIds } } } },
        { siswaAccess: { some: { siswaId: userId } } },
      ],
    },
    select: { id: true, publishedAt: true, deadlineAt: true, deadlineDurationMinutes: true },
  });
  if (!task) return { error: "Tugas tidak ditemukan atau belum tersedia.", statusCode: 404 };

  const current = await prisma.tugasSubmission.findUnique({
    where: { tugasId_actorId: { tugasId: task.id, actorId: userId } },
    select: { submittedAt: true },
  });
  if (current?.submittedAt) return { error: "Tugas ini sudah dikumpulkan.", statusCode: 409 };

  const effectiveDeadline = task.deadlineAt ||
    (task.publishedAt && task.deadlineDurationMinutes
      ? new Date(task.publishedAt.getTime() + task.deadlineDurationMinutes * 60_000)
      : null);
  const late = Boolean(effectiveDeadline && effectiveDeadline.getTime() < Date.now());
  try {
    const submission = await prisma.tugasSubmission.create({
      data: {
        tugasId: task.id,
        actorId: userId,
        status: late ? "TERLAMBAT" : "Sudah Dikumpulkan",
        jawabanText: text,
        submittedAt: new Date(),
      },
      select: { id: true, status: true, submittedAt: true },
    });
    return { id: submission.id, status: submission.status, submittedAt: submission.submittedAt?.toISOString() };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return { error: "Tugas ini sudah dikumpulkan.", statusCode: 409 };
    }
    throw error;
  }
}

export async function submitPrismaStaffTask(userId: string, role: string, taskId: string, answer: unknown) {
  if (role !== "super_admin") {
    return { error: "Hanya Super Admin yang dapat mengerjakan tugas dalam mode staf.", statusCode: 403 };
  }
  const text = typeof answer === "string" ? answer.trim() : "";
  if (!text || text.length > 20000) return { error: "Jawaban wajib diisi (maksimal 20.000 karakter).", statusCode: 400 };
  const task = await prisma.tugas.findFirst({
    where: { id: taskId, publishedAt: { lte: new Date() } },
    select: { id: true, deadlineAt: true },
  });
  if (!task) return { error: "Tugas tidak ditemukan atau belum dipublikasikan.", statusCode: 404 };
  const existing = await prisma.tugasSubmission.findUnique({
    where: { tugasId_actorId: { tugasId: task.id, actorId: userId } },
    select: { submittedAt: true },
  });
  if (existing?.submittedAt) return { error: "Tugas ini sudah dikumpulkan oleh akunmu.", statusCode: 409 };
  const late = Boolean(task.deadlineAt && task.deadlineAt.getTime() < Date.now());
  try {
    const submission = await prisma.tugasSubmission.create({
      data: {
        tugasId: task.id,
        actorId: userId,
        status: late ? "TERLAMBAT" : "Sudah Dikumpulkan",
        jawabanText: text,
        submittedAt: new Date(),
      },
      select: { id: true, status: true, submittedAt: true },
    });
    return { id: submission.id, status: submission.status, submittedAt: submission.submittedAt?.toISOString() };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return { error: "Tugas ini sudah dikumpulkan oleh akunmu.", statusCode: 409 };
    }
    throw error;
  }
}

export async function getPrismaStudentAssessments(userId: string) {
  const classIds = await getStudentClassIds(userId);
  const rows = await prisma.asesmen.findMany({
    where: {
      status: StatusAsesmen.PROSES,
      publishedAt: { not: null },
      soal: { some: {} },
      OR: [
        { kelasTujuan: { some: { kelasId: { in: classIds } } } },
        { siswaAccess: { some: { siswaId: userId } } },
      ],
    },
    include: {
      mapel: { select: { nama: true } },
      _count: { select: { soal: true } },
      submission: {
        where: { actorId: userId },
        select: { submittedAt: true, nilaiAkhir: true, jumlahBenar: true, jumlahSoal: true },
      },
    },
    orderBy: { publishedAt: "asc" },
  });
  const now = Date.now();
  return rows.map((row) => {
    const effectiveDeadline = row.deadlineAt ||
      (row.publishedAt && row.deadlineDurationMinutes
        ? new Date(row.publishedAt.getTime() + row.deadlineDurationMinutes * 60_000)
        : null);
    return {
      id: row.id,
      judul: row.judul,
      mataPelajaran: row.mapel?.nama || "—",
      tanggal: (row.publishedAt || row.createdAt).toISOString(),
      durasiMenit: row.durasiMenit,
      jumlahSoal: row._count.soal,
      status: row.publishedAt && row.publishedAt.getTime() <= now && (!effectiveDeadline || effectiveDeadline.getTime() >= now)
        ? "Tersedia"
        : effectiveDeadline && effectiveDeadline.getTime() < now ? "Ditutup" : "Mendatang",
      hasil: row.submission[0]?.submittedAt ? {
        skor: row.submission[0].nilaiAkhir,
        jumlahBenar: row.submission[0].jumlahBenar,
        jumlahSoal: row.submission[0].jumlahSoal,
      } : null,
    };
  });
}

export async function getPrismaStudentAssessmentDetail(userId: string, assessmentId: string) {
  const classIds = await getStudentClassIds(userId);
  const assessment = await prisma.asesmen.findFirst({
    where: {
      id: assessmentId,
      OR: [
        { kelasTujuan: { some: { kelasId: { in: classIds } } } },
        { siswaAccess: { some: { siswaId: userId } } },
      ],
    },
    include: {
      mapel: { select: { nama: true } },
      soal: {
        orderBy: [{ urutan: "asc" }, { id: "asc" }],
        include: { opsi: { orderBy: [{ urutan: "asc" }, { id: "asc" }], select: { teks: true } } },
      },
    },
  });
  if (!assessment) return null;

  const now = new Date();
  const effectiveDeadline = assessment.deadlineAt ||
    (assessment.publishedAt && assessment.deadlineDurationMinutes
      ? new Date(assessment.publishedAt.getTime() + assessment.deadlineDurationMinutes * 60_000)
      : null);
  const available = assessment.status === StatusAsesmen.PROSES &&
    assessment.publishedAt !== null && assessment.publishedAt <= now &&
    (!effectiveDeadline || effectiveDeadline >= now);
  const info = {
    id: assessment.id,
    judul: assessment.judul,
    mataPelajaran: assessment.mapel?.nama || "—",
    durasiMenit: assessment.durasiMenit,
  };
  const existing = await prisma.submission.findUnique({
    where: { asesmenId_actorId: { asesmenId: assessment.id, actorId: userId } },
    select: { id: true, status: true, submittedAt: true, mulaiPada: true, nilaiAkhir: true, jumlahBenar: true, jumlahSoal: true, jawabanDraft: true },
  });
  if (existing?.submittedAt) {
    return {
      ujian: info,
      status: available ? "Tersedia" : "Ditutup",
      sudahDikerjakan: true,
      hasil: {
        skor: existing.nilaiAkhir,
        jumlahBenar: existing.jumlahBenar,
        jumlahSoal: existing.jumlahSoal,
      },
      soal: [],
      remainingSeconds: null,
      jawaban: {},
    };
  }
  if (assessment.soal.length === 0) {
    return {
      ujian: info,
      status: "Belum ada soal",
      sudahDikerjakan: false,
      hasil: null,
      soal: [],
      remainingSeconds: null,
      jawaban: {},
    };
  }
  if (!available) {
    return {
      ujian: info,
      status: effectiveDeadline && effectiveDeadline < now ? "Ditutup" : "Mendatang",
      sudahDikerjakan: false,
      hasil: null,
      soal: [],
      remainingSeconds: null,
      jawaban: {},
    };
  }

  let attempt = existing;
  if (!attempt) {
    try {
      attempt = await prisma.submission.create({
        data: { asesmenId: assessment.id, actorId: userId, status: "PROSES" },
        select: { id: true, status: true, submittedAt: true, mulaiPada: true, nilaiAkhir: true, jumlahBenar: true, jumlahSoal: true, jawabanDraft: true },
      });
    } catch (error) {
      if (!isPrismaNotFound(error) && error && typeof error === "object" && "code" in error && error.code === "P2002") {
        attempt = await prisma.submission.findUnique({
          where: { asesmenId_actorId: { asesmenId: assessment.id, actorId: userId } },
          select: { id: true, status: true, submittedAt: true, mulaiPada: true, nilaiAkhir: true, jumlahBenar: true, jumlahSoal: true, jawabanDraft: true },
        });
      } else {
        throw error;
      }
    }
  }
  if (!attempt) return null;
  const remainingSeconds = assessment.durasiMenit == null
    ? null
    : Math.max(0, Math.ceil((attempt.mulaiPada.getTime() + assessment.durasiMenit * 60_000 - Date.now()) / 1000));

  return {
    ujian: info,
    status: available ? "Tersedia" : "Ditutup",
    sudahDikerjakan: false,
    hasil: null,
    remainingSeconds,
    jawaban: parseAnswerDraft(attempt.jawabanDraft),
    soal: assessment.soal.map((question) => ({
      id: question.id,
      pertanyaan: question.pertanyaan,
      tipe: question.tipe,
      pilihan: question.opsi.map((option) => option.teks),
    })),
  };
}

export async function getPrismaStaffAssessmentDetail(userId: string, role: string, assessmentId: string) {
  if (role !== "super_admin") return null;
  const assessment = await prisma.asesmen.findUnique({
    where: { id: assessmentId },
    include: {
      mapel: { select: { nama: true } },
      soal: {
        orderBy: [{ urutan: "asc" }, { id: "asc" }],
        include: { opsi: { orderBy: [{ urutan: "asc" }, { id: "asc" }], select: { teks: true } } },
      },
    },
  });
  if (!assessment) return null;

  const now = new Date();
  const available = assessment.status === StatusAsesmen.PROSES &&
    assessment.publishedAt !== null && assessment.publishedAt <= now &&
    (!assessment.deadlineAt || assessment.deadlineAt >= now);
  const info = {
    id: assessment.id,
    judul: assessment.judul,
    mataPelajaran: assessment.mapel?.nama || "—",
    durasiMenit: assessment.durasiMenit,
  };
  const select = {
    id: true,
    status: true,
    submittedAt: true,
    mulaiPada: true,
    nilaiAkhir: true,
    jumlahBenar: true,
    jumlahSoal: true,
    jawabanDraft: true,
  } as const;
  let attempt = await prisma.submission.findUnique({
    where: { asesmenId_actorId: { asesmenId: assessment.id, actorId: userId } },
    select,
  });
  if (attempt?.submittedAt) {
    return {
      ujian: info, status: available ? "Tersedia" : "Ditutup", sudahDikerjakan: true,
      hasil: { skor: attempt.nilaiAkhir, jumlahBenar: attempt.jumlahBenar, jumlahSoal: attempt.jumlahSoal },
      soal: [], remainingSeconds: null, jawaban: {},
    };
  }
  if (!available) {
    return {
      ujian: info,
      status: assessment.deadlineAt && assessment.deadlineAt < now ? "Ditutup" : "Mendatang",
      sudahDikerjakan: false, hasil: null, soal: [], remainingSeconds: null, jawaban: {},
    };
  }
  if (!attempt) {
    try {
      attempt = await prisma.submission.create({
        data: { asesmenId: assessment.id, actorId: userId, status: "PROSES" },
        select,
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
        attempt = await prisma.submission.findUnique({
          where: { asesmenId_actorId: { asesmenId: assessment.id, actorId: userId } },
          select,
        });
      } else {
        throw error;
      }
    }
  }
  if (!attempt) return null;
  const remainingSeconds = assessment.durasiMenit == null
    ? null
    : Math.max(0, Math.ceil((attempt.mulaiPada.getTime() + assessment.durasiMenit * 60_000 - Date.now()) / 1000));
  return {
    ujian: info, status: "Tersedia", sudahDikerjakan: false, hasil: null, remainingSeconds,
    jawaban: parseAnswerDraft(attempt.jawabanDraft),
    soal: assessment.soal.map((question) => ({
      id: question.id, pertanyaan: question.pertanyaan, tipe: question.tipe,
      pilihan: question.opsi.map((option) => option.teks),
    })),
  };
}

export async function submitPrismaStaffAssessment(userId: string, role: string, assessmentId: string) {
  if (role !== "super_admin") {
    return { error: "Hanya Super Admin yang dapat mengerjakan asesmen dalam mode staf.", status: 403 };
  }
  return submitPrismaAssessment(userId, assessmentId);
}

export async function savePrismaAssessmentDraft(userId: string, assessmentId: string, rawAnswers: unknown) {
  if (!rawAnswers || typeof rawAnswers !== "object" || Array.isArray(rawAnswers)) {
    return { error: "Jawaban tidak valid.", status: 400 };
  }
  const now = new Date();
  const assessment = await prisma.asesmen.findFirst({
    where: {
      id: assessmentId,
      status: StatusAsesmen.PROSES,
      publishedAt: { lte: now },
      OR: [{ deadlineAt: null }, { deadlineAt: { gte: now } }],
    },
    include: {
      soal: {
        orderBy: [{ urutan: "asc" }, { id: "asc" }],
        include: { opsi: { select: { id: true } } },
      },
    },
  });
  if (!assessment) return { error: "Asesmen tidak ditemukan atau sudah ditutup.", status: 404 };
  const answers = rawAnswers as Record<string, unknown>;
  const questions = new Map(assessment.soal.map((question) => [question.id, question]));
  if (Object.keys(answers).some((id) => !questions.has(id))) {
    return { error: "Jawaban memuat soal yang tidak termasuk asesmen ini.", status: 400 };
  }
  const normalized: Record<string, unknown> = {};
  for (const [questionId, answer] of Object.entries(answers)) {
    const question = questions.get(questionId);
    if (!question) continue;
    if (question.tipe === "ESSAY") {
      if (typeof answer !== "string" || answer.length > 20000) {
        return { error: "Jawaban esai tidak valid atau terlalu panjang.", status: 400 };
      }
      normalized[questionId] = answer;
      continue;
    }
    const indexes = Array.isArray(answer) ? answer : [answer];
    if (indexes.some((index) => !Number.isInteger(index) || Number(index) < 0 || Number(index) >= question.opsi.length)) {
      return { error: "Pilihan jawaban tidak valid.", status: 400 };
    }
    if (indexes.length) {
      normalized[questionId] = question.tipe === "CHECKBOX"
        ? [...new Set(indexes as number[])]
        : indexes[0] as number;
    }
  }

  const durationCutoff = assessment.durasiMenit == null
    ? undefined
    : new Date(Date.now() - assessment.durasiMenit * 60_000);
  const saved = await prisma.submission.updateMany({
    where: {
      asesmenId: assessment.id,
      actorId: userId,
      status: "PROSES",
      submittedAt: null,
      ...(durationCutoff ? { mulaiPada: { gt: durationCutoff } } : {}),
    },
    data: { jawabanDraft: JSON.stringify(normalized) },
  });
  if (saved.count !== 1) return { error: "Percobaan tidak tersedia atau waktu pengerjaan habis.", status: 409 };
  return { saved: true };
}

export async function submitPrismaAssessment(userId: string, assessmentId: string) {
  const now = new Date();
  const assessment = await prisma.asesmen.findFirst({
    where: {
      id: assessmentId,
      status: StatusAsesmen.PROSES,
      publishedAt: { lte: now },
      OR: [{ deadlineAt: null }, { deadlineAt: { gte: now } }],
    },
    include: {
      soal: {
        orderBy: [{ urutan: "asc" }, { id: "asc" }],
        include: { opsi: { orderBy: [{ urutan: "asc" }, { id: "asc" }], select: { id: true, isBenar: true } } },
      },
    },
  });
  if (!assessment) return { error: "Asesmen tidak ditemukan atau sudah ditutup.", status: 404 };

  const attempt = await prisma.submission.findUnique({
    where: { asesmenId_actorId: { asesmenId: assessment.id, actorId: userId } },
    select: { id: true, status: true, submittedAt: true, mulaiPada: true, jawabanDraft: true },
  });
  if (!attempt || attempt.submittedAt) return { error: "Percobaan tidak tersedia atau sudah dikirim.", status: 409 };

  const answers = parseAnswerDraft(attempt.jawabanDraft);
  const knownQuestionIds = new Set(assessment.soal.map(({ id }) => id));
  if (Object.keys(answers).some((id) => !knownQuestionIds.has(id))) {
    return { error: "Jawaban memuat soal yang tidak termasuk asesmen ini.", status: 400 };
  }

  let correctCount = 0;
  const hasEssay = assessment.soal.some((question) => question.tipe === "ESSAY");
  const answerRows = [];
  for (const question of assessment.soal) {
    const raw = answers[question.id];
    if (question.tipe === "ESSAY") {
      const text = typeof raw === "string" ? raw.trim() : "";
      if (text.length > 20000) return { error: "Jawaban esai terlalu panjang.", status: 400 };
      answerRows.push({ soalId: question.id, jawabanEssay: text || null, opsiDipilih: [] as string[] });
      continue;
    }

    const indexes = Array.isArray(raw)
      ? raw
      : Number.isInteger(raw) ? [raw as number] : [];
    if (indexes.some((index) => !Number.isInteger(index) || index < 0 || index >= question.opsi.length)) {
      return { error: "Pilihan jawaban tidak valid.", status: 400 };
    }
    const selectedIds = [...new Set(indexes)].map((index) => question.opsi[index].id);
    const correctIds = question.opsi.filter(({ isBenar }) => isBenar).map(({ id }) => id);
    const isCorrect = question.tipe === "CHECKBOX"
      ? correctIds.length > 0 && selectedIds.length === correctIds.length && selectedIds.every((id) => correctIds.includes(id))
      : selectedIds.length === 1 && selectedIds[0] === correctIds[0];
    if (isCorrect) correctCount += 1;
    answerRows.push({ soalId: question.id, jawabanEssay: null, opsiDipilih: selectedIds });
  }

  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.submission.updateMany({
        where: { id: attempt.id, submittedAt: null, status: "PROSES" },
        data: {
          submittedAt: new Date(),
          status: hasEssay ? "MENUNGGU_PENILAIAN" : "SELESAI",
          nilaiAkhir: hasEssay
            ? null
            : assessment.soal.length ? Math.round((correctCount / assessment.soal.length) * 100) : 0,
          jumlahBenar: correctCount,
          jumlahSoal: assessment.soal.length,
        },
      });
      if (claimed.count !== 1) throw new Error("ATTEMPT_ALREADY_SUBMITTED");
      for (const answer of answerRows) {
        await tx.jawabanSiswa.create({
          data: {
            submissionId: attempt.id,
            soalId: answer.soalId,
            jawabanEssay: answer.jawabanEssay,
            opsiDipilih: {
              create: answer.opsiDipilih.map((opsiJawabanId) => ({ opsiJawabanId })),
            },
          },
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ATTEMPT_ALREADY_SUBMITTED") {
      return { error: "Percobaan ini sudah dikirim.", status: 409 };
    }
    throw error;
  }
  return {
    skor: hasEssay ? null : assessment.soal.length ? Math.round((correctCount / assessment.soal.length) * 100) : 0,
    jumlahBenar: correctCount,
    jumlahSoal: assessment.soal.length,
    menungguPenilaian: hasEssay,
  };
}

export function isModernPrismaId(id: unknown): id is string {
  return typeof id === "string" && !/^\d+$/.test(id);
}
