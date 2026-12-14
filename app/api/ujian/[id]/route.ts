import { NextResponse } from "next/server";
import { getCurrentSiswa } from "@/lib/currentSiswa";
import { getUjianDetail } from "@/lib/queries";
import { getPrismaStudentAssessmentDetail, isModernPrismaId } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function GET(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const siswa = await getCurrentSiswa();
  if (!siswa) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const detail = isModernPrismaId(siswa.id)
    ? await getPrismaStudentAssessmentDetail(siswa.id, params.id)
    : await getUjianDetail(siswa, params.id);
  if (!detail) {
    return NextResponse.json({ error: "Ujian tidak ditemukan" }, { status: 404 });
  }

  const { hasil, ...rest } = detail;
  return NextResponse.json(detail.sudahDikerjakan ? { ...rest, hasil } : rest);
}
