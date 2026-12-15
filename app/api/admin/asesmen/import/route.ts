import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma, StatusAsesmen, TipeAsesmen } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageLearningContent } from "@/lib/permissions";
import { readAssessmentImport } from "@/lib/assessmentImport";
import { SpreadsheetInputError } from "@/lib/spreadsheetImport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isUniqueConstraintError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!canManageLearningContent(user.role) || typeof user.id !== "string") {
    return NextResponse.json({ error: "Impor asesmen hanya untuk Admin, Super Admin, atau Guru Prisma." }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function" || typeof file.name !== "string") {
    return NextResponse.json({ error: "Pilih file .xlsx, .docx, atau PDF teks." }, { status: 400 });
  }

  try {
    const imported = await readAssessmentImport(file);
    const [classes, subject] = await Promise.all([
      prisma.kelas.findMany({
        where: { judul: { in: imported.classNames } },
        select: { id: true, judul: true },
      }),
      imported.subjectName
        ? prisma.mapel.findUnique({ where: { nama: imported.subjectName }, select: { id: true } })
        : Promise.resolve(null),
    ]);

    const classIdsByName = new Map(classes.map((item) => [item.judul.toLocaleLowerCase("id-ID"), item.id]));
    const classIds = [...new Set(imported.classNames.map((name) => classIdsByName.get(name.toLocaleLowerCase("id-ID"))).filter((id): id is string => !!id))];
    if (classIds.length !== imported.classNames.length) {
      const missing = imported.classNames.filter((name) => !classIdsByName.has(name.toLocaleLowerCase("id-ID")));
      return NextResponse.json({ error: `Kelas tidak ditemukan: ${missing.join(", ")}.` }, { status: 400 });
    }
    if (imported.subjectName && !subject) {
      return NextResponse.json({ error: `Mata pelajaran "${imported.subjectName}" belum terdaftar.` }, { status: 400 });
    }

    if (user.role === "guru") {
      const assignments = await prisma.kelasGuruMapel.findMany({
        where: {
          guruId: user.id,
          kelasId: { in: classIds },
          ...(subject ? { mapelId: subject.id } : {}),
        },
        select: { kelasId: true },
        distinct: ["kelasId"],
      });
      if (assignments.length !== classIds.length) {
        return NextResponse.json({ error: "Guru hanya dapat mengimpor asesmen untuk kelas dan mapel yang ditugaskan." }, { status: 403 });
      }
    }

    const assessment = await prisma.asesmen.create({
      data: {
        guruId: user.id,
        accessToken: randomBytes(24).toString("base64url"),
        judul: imported.title,
        tipe: imported.type === "UJIAN" ? TipeAsesmen.UJIAN : TipeAsesmen.KUIS,
        mapelId: subject?.id || null,
        durasiMenit: imported.durationMinutes,
        deskripsi: imported.description,
        status: StatusAsesmen.PROSES,
        publishedAt: imported.publishedAt || new Date(),
        deadlineAt: imported.deadlineAt,
        kelasTujuan: { create: classIds.map((kelasId) => ({ kelas: { connect: { id: kelasId } } })) },
        soal: {
          create: imported.questions.map((question, index) => ({
            urutan: index + 1,
            tipe: question.type,
            pertanyaan: question.prompt,
            ...(question.options.length
              ? {
                  opsi: {
                    create: question.options.map((option, optionIndex) => ({
                      teks: option.text,
                      isBenar: option.correct,
                      urutan: optionIndex + 1,
                    })),
                  },
                }
              : {}),
          })),
        },
      },
      select: { id: true, judul: true, _count: { select: { soal: true } } },
    });

    return NextResponse.json({
      assessment: {
        id: assessment.id,
        title: assessment.judul,
        questionCount: assessment._count.soal,
      },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof SpreadsheetInputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "Impor bertabrakan dengan data yang dibuat bersamaan. Coba ulangi." }, { status: 409 });
    }
    console.error(error);
    return NextResponse.json({ error: "Impor asesmen gagal karena kesalahan server." }, { status: 500 });
  }
}
