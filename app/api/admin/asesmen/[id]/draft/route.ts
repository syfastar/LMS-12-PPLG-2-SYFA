import { NextResponse } from "next/server";
import { getApiUser } from "@/lib/session";
import { savePrismaAssessmentDraft } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (user.role !== "admin" && user.role !== "super_admin") {
    return NextResponse.json({ error: "Role ini tidak dapat mengerjakan asesmen dalam mode staf." }, { status: 403 });
  }
  if (typeof user.id !== "string") {
    return NextResponse.json({ error: "Akun Prisma tidak valid." }, { status: 403 });
  }
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const answers = body && typeof body === "object" && "jawaban" in body ? body.jawaban : null;
  const result = await savePrismaAssessmentDraft(user.id, id, answers);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
