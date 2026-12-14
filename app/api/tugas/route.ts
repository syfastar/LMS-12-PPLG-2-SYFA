import { NextResponse } from "next/server";
import { getCurrentSiswa } from "@/lib/currentSiswa";
import { getTugas } from "@/lib/queries";
import { getPrismaStudentTasks, isModernPrismaId } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const siswa = await getCurrentSiswa();
  if (!siswa) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }
  const tasks = isModernPrismaId(siswa.id)
    ? await getPrismaStudentTasks(siswa.id)
    : await getTugas(siswa);
  return NextResponse.json(tasks);
}
