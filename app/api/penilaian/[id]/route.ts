import { NextResponse } from "next/server";
import { getApiUser } from "@/lib/session";
import { setNilai } from "@/lib/admin";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PUT(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });
  if (user.role !== "guru") return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });

  const body: unknown = await request.json().catch(() => ({}));
  try {
    if (!/^\d+$/.test(String(params.id))) {
      if (typeof user.id !== "string") {
        return NextResponse.json({ error: "Aksi ini memerlukan akun Guru Lumina." }, { status: 409 });
      }
      const data = body && typeof body === "object" ? body as Record<string, unknown> : {};
      const rawValue = data.nilai;
      let nilai: number | null = null;
      if (rawValue !== null && rawValue !== "" && rawValue !== undefined) {
        nilai = Number(rawValue);
        if (!Number.isFinite(nilai) || nilai < 0 || nilai > 100) {
          return NextResponse.json({ error: "Nilai harus berupa angka 0 sampai 100." }, { status: 400 });
        }
        nilai = Math.round(nilai * 10) / 10;
      }
      const submission = await prisma.tugasSubmission.findFirst({
        where: { id: String(params.id), tugas: { guruId: user.id }, submittedAt: { not: null } },
        select: { id: true },
      });
      if (!submission) return NextResponse.json({ error: "Pengumpulan tidak ditemukan." }, { status: 404 });
      const updated = await prisma.tugasSubmission.update({
        where: { id: submission.id },
        data: { nilai },
        select: { nilai: true },
      });
      return NextResponse.json({ id: submission.id, nilai: updated.nilai });
    }
    const legacyBody = body && typeof body === "object" ? body as Record<string, unknown> : {};
    const result = await setNilai(params.id, legacyBody.nilai);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Terjadi kesalahan di server." }, { status: 500 });
  }
}
