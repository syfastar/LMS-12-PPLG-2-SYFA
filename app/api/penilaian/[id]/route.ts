import { NextResponse } from "next/server";
import { getApiUser } from "@/lib/session";
import { setNilai } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function PUT(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });
  if (user.role !== "guru") return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  try {
    const result = await setNilai(params.id, body.nilai);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Terjadi kesalahan di server." }, { status: 500 });
  }
}
