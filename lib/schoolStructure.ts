import { Role, type Prisma } from "@prisma/client";

type ClassInput = {
  jenjang: string;
  jurusan: string;
  tingkat: number;
  rombel: string;
};

export type ClassReferenceInput = {
  jenjang: string;
  jurusanId: string | null;
  tingkat: number;
  rombel: string;
};

export function buildClassReferenceLabel(input: ClassReferenceInput, jurusanName: string | null) {
  return jurusanName
    ? `${input.tingkat} ${jurusanName} ${input.rombel}`
    : `${input.jenjang} ${input.tingkat} ${input.rombel}`;
}

export async function createClassReference(tx: Prisma.TransactionClient, input: ClassReferenceInput) {
  const jurusan = input.jurusanId
    ? await tx.jurusan.findUnique({ where: { id: input.jurusanId }, select: { id: true, nama: true } })
    : null;
  if (input.jurusanId && !jurusan) throw new Error("MAJOR_NOT_FOUND");
  const label = buildClassReferenceLabel(input, jurusan?.nama || null);
  const existing = await tx.kelasReferensi.findUnique({ where: { label } });
  if (existing) {
    if (
      existing.jenjang !== input.jenjang ||
      existing.tingkat !== input.tingkat ||
      existing.rombel !== input.rombel ||
      existing.jurusanId !== jurusan?.id
    ) {
      throw new Error("CLASS_LABEL_CONFLICT");
    }
    return { reference: existing, label, created: false };
  }
  const reference = await tx.kelasReferensi.create({
    data: {
      label,
      jenjang: input.jenjang,
      tingkat: input.tingkat,
      rombel: input.rombel,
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
  const label = `${input.tingkat} ${input.jurusan} ${input.rombel}`;
  const jurusan = await tx.jurusan.upsert({
    where: { nama: input.jurusan },
    create: { nama: input.jurusan },
    update: {},
  });
  let reference = await tx.kelasReferensi.findUnique({ where: { label } });

  if (reference) {
    if (
      reference.jenjang !== input.jenjang ||
      reference.tingkat !== input.tingkat ||
      reference.rombel !== input.rombel ||
      reference.jurusanId !== jurusan.id
    ) {
      throw new Error("CLASS_LABEL_CONFLICT");
    }
  } else {
    reference = await tx.kelasReferensi.create({
      data: {
        label,
        jenjang: input.jenjang,
        tingkat: input.tingkat,
        rombel: input.rombel,
        jurusanId: jurusan.id,
      },
    });
  }

  const existingClass = await tx.kelas.findUnique({
    where: { kelasReferensiId: reference.id },
    select: { id: true },
  });
  if (existingClass) return { label, created: false };

  await tx.kelas.create({
    data: { judul: label, kelasReferensiId: reference.id },
  });
  return { label, created: true };
}
