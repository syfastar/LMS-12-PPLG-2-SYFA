import { Role, type Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import {
  buildClassReferenceLabel,
  isValidClassGrade,
  normalizeSchoolLevel,
  type ClassReferenceInput,
} from "@/lib/schoolStructureShared";

export {
  buildClassReferenceLabel,
  isValidClassGrade,
  normalizeSchoolLevel,
} from "@/lib/schoolStructureShared";

type ClassInput = {
  jenjang: string;
  jurusan: string;
  tingkat: number;
  rombel: string;
};

export function buildClassReferenceUniqueKey(input: ClassReferenceInput) {
  const canonical = JSON.stringify([
    input.jenjang.trim().toLocaleLowerCase("id-ID"),
    input.tingkat,
    input.jurusanId?.toLocaleLowerCase("id-ID") || null,
    input.rombel.trim().toLocaleLowerCase("id-ID"),
  ]);
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

export async function createClassReference(tx: Prisma.TransactionClient, input: ClassReferenceInput) {
  const jenjang = normalizeSchoolLevel(input.jenjang);
  const rombel = input.rombel.trim();
  if (!jenjang || !isValidClassGrade(jenjang, input.tingkat) || !rombel || rombel.length > 50) {
    throw new Error("CLASS_REFERENCE_INVALID");
  }
  const jurusan = input.jurusanId
    ? await tx.jurusan.findUnique({ where: { id: input.jurusanId }, select: { id: true, nama: true } })
    : null;
  if (input.jurusanId && !jurusan) throw new Error("MAJOR_NOT_FOUND");
  const normalizedInput = { ...input, jenjang, jurusanId: jurusan?.id || null, rombel };
  const label = buildClassReferenceLabel(normalizedInput, jurusan?.nama || null);
  const uniqueKey = buildClassReferenceUniqueKey(normalizedInput);
  const existing = await tx.kelasReferensi.findUnique({ where: { uniqueKey } });
  if (existing) {
    return { reference: existing, label, created: false };
  }
  const reference = await tx.kelasReferensi.create({
    data: {
      label,
      uniqueKey,
      jenjang,
      tingkat: input.tingkat,
      rombel,
      jurusanId: jurusan?.id || null,
    },
  });
  return { reference, label, created: true };
}

export async function createClassFromReference(tx: Prisma.TransactionClient, referenceId: string) {
  const reference = await tx.kelasReferensi.findUnique({
    where: { id: referenceId },
    include: {
      kelas: { select: { id: true, judul: true } },
      siswa: { where: { role: Role.SISWA }, select: { id: true } },
    },
  });
  if (!reference) throw new Error("CLASS_REFERENCE_NOT_FOUND");
  if (
    reference.tingkat === null ||
    !reference.rombel ||
    !isValidClassGrade(reference.jenjang, reference.tingkat)
  ) {
    throw new Error("CLASS_REFERENCE_INVALID");
  }

  const kelas = reference.kelas || await tx.kelas.create({
    data: { judul: reference.label, kelasReferensiId: reference.id },
    select: { id: true, judul: true },
  });
  if (reference.siswa.length) {
    await tx.kelasSiswa.createMany({
      data: reference.siswa.map((siswa) => ({ kelasId: kelas.id, siswaId: siswa.id })),
      skipDuplicates: true,
    });
  }
  return { kelas, created: !reference.kelas };
}

export async function createClassStructure(tx: Prisma.TransactionClient, input: ClassInput) {
  const jenjang = normalizeSchoolLevel(input.jenjang);
  const jurusanName = input.jurusan.trim();
  const rombel = input.rombel.trim();
  if (!jenjang || !isValidClassGrade(jenjang, input.tingkat) || !jurusanName || !rombel) {
    throw new Error("CLASS_REFERENCE_INVALID");
  }
  const jurusan = await tx.jurusan.upsert({
    where: { nama: jurusanName },
    create: { nama: jurusanName },
    update: {},
  });
  const { reference, label } = await createClassReference(tx, {
    jenjang,
    jurusanId: jurusan.id,
    tingkat: input.tingkat,
    rombel,
  });
  const result = await createClassFromReference(tx, reference.id);
  return { label, created: result.created };
}
