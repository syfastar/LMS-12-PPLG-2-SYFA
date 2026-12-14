import { NextResponse } from "next/server";
import { getCurrentSiswa } from "@/lib/currentSiswa";
import { getUjian } from "@/lib/queries";
import { getPrismaStudentAssessments, isModernPrismaId } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const siswa = await getCurrentSiswa();
  if (!siswa) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }
  if (isModernPrismaId(siswa.id)) {
    const assessments = await getPrismaStudentAssessments(siswa.id);
    return NextResponse.json(assessments.map(({ hasil, ...assessment }) => assessment));
  }
  const ujian = await getUjian(siswa);
  return NextResponse.json(
    ujian.map(({ hasil, ...u }) => u) // bentuk respons sama seperti versi sebelumnya
  );
}
