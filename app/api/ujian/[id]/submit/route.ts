import { NextResponse } from "next/server";
import { getCurrentSiswa } from "@/lib/currentSiswa";
import { kumpulkanUjian } from "@/lib/queries";
import { isModernPrismaId, submitPrismaAssessment } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function POST(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const siswa = await getCurrentSiswa();
  if (!siswa) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  if (isModernPrismaId(siswa.id)) {
    const result = await submitPrismaAssessment(siswa.id, params.id);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  }
  const result = await kumpulkanUjian(siswa, params.id, body.jawaban || {});
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}
