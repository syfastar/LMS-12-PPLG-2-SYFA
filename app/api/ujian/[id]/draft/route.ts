import { NextResponse } from "next/server";
import { getCurrentSiswa } from "@/lib/currentSiswa";
import { isModernPrismaId, savePrismaAssessmentDraft } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const siswa = await getCurrentSiswa();
  if (!siswa) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!isModernPrismaId(siswa.id)) {
    return NextResponse.json({ error: "Draf server hanya tersedia untuk akun Lumina." }, { status: 409 });
  }
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const answers = body && typeof body === "object" && "jawaban" in body ? body.jawaban : null;
  const result = await savePrismaAssessmentDraft(siswa.id, id, answers);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
