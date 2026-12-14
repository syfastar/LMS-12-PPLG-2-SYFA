import { NextResponse } from "next/server";
import { getCurrentSiswa } from "@/lib/currentSiswa";
import { getMateri } from "@/lib/queries";
import { getPrismaStudentMaterials, isModernPrismaId } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const siswa = await getCurrentSiswa();
  if (!siswa) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }
  const materi = isModernPrismaId(siswa.id)
    ? await getPrismaStudentMaterials(siswa.id)
    : await getMateri(siswa.kelas);
  return NextResponse.json(materi);
}
