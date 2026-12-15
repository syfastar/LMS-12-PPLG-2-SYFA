import type { Prisma } from "@prisma/client";

type ClassViewerRole = "admin" | "super_admin" | "kepsek" | "kurikulum" | "guru" | "siswa";

export function buildClassAccessWhere({
  classId,
  userId,
  role,
  studentReferenceId,
}: {
  classId: string;
  userId: string;
  role: ClassViewerRole;
  studentReferenceId?: string | null;
}): Prisma.KelasWhereInput {
  if (role === "guru") {
    return { id: classId, guruMapel: { some: { guruId: userId } } };
  }
  if (role === "siswa") {
    return {
      id: classId,
      OR: [
        { siswa: { some: { siswaId: userId } } },
        ...(studentReferenceId ? [{ kelasReferensiId: studentReferenceId }] : []),
      ],
    };
  }
  return { id: classId };
}
