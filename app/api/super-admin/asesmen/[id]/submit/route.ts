import { NextResponse } from "next/server";
import { getApiUser } from "@/lib/session";
import { submitPrismaStaffAssessment } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (typeof user.id !== "string") {
    return NextResponse.json({ error: "Akun Prisma tidak valid." }, { status: 403 });
  }
  const { id } = await context.params;
  const result = await submitPrismaStaffAssessment(user.id, user.role, id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
