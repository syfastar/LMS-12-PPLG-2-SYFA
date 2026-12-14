import { NextResponse } from "next/server";
import { getApiUser } from "@/lib/session";
import { submitPrismaStaffTask } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (user.role !== "super_admin" || typeof user.id !== "string") {
    return NextResponse.json({ error: "Hanya Super Admin yang dapat mencoba tugas sebagai staf." }, { status: 403 });
  }
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const answer = body && typeof body === "object" && "jawaban" in body ? body.jawaban : null;
  const result = await submitPrismaStaffTask(user.id, user.role, id, answer);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.statusCode });
  return NextResponse.json(result);
}
