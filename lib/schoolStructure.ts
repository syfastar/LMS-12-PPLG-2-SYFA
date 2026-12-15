import type { Prisma } from "@prisma/client";

type ClassInput = {
  jenjang: string;
  jurusan: string;
  tingkat: number;
  rombel: string;
};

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
