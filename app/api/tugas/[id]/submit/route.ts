import { NextResponse } from "next/server";
import { getCurrentSiswa } from "@/lib/currentSiswa";
import { kumpulkanTugas } from "@/lib/queries";
import { isModernPrismaId, submitPrismaTask } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function POST(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const siswa = await getCurrentSiswa();
  if (!siswa) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  if (isModernPrismaId(siswa.id)) {
    const result = await submitPrismaTask(siswa.id, params.id, body.jawaban ?? body.isiJawaban);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.statusCode });
    return NextResponse.json(result);
  }
  const result = await kumpulkanTugas({ ...siswa, id: Number(siswa.id) }, params.id, body.isiJawaban || "", body.berkasId);
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}
