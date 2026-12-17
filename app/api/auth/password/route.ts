import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user || typeof user.id !== "string") {
    return NextResponse.json({ error: "Masuk ulang untuk mengganti password." }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const data = body as Record<string, unknown>;
  const currentPassword = typeof data.currentPassword === "string" ? data.currentPassword : "";
  const newPassword = typeof data.newPassword === "string" ? data.newPassword : "";
  const confirmation = typeof data.confirmation === "string" ? data.confirmation : "";
  if (newPassword.length < 12 || newPassword.length > 200) {
    return NextResponse.json({ error: "Password baru minimal 12 karakter dan maksimal 200 karakter." }, { status: 400 });
  }
  if (newPassword !== confirmation) {
    return NextResponse.json({ error: "Konfirmasi password baru tidak sama." }, { status: 400 });
  }
  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { password: true, role: true },
  });
  if (!account) return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  if (!verifyPassword(currentPassword, account.password)) {
    return NextResponse.json({ error: "Password lama tidak sesuai." }, { status: 400 });
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashPassword(newPassword), passwordSementara: false },
  });
  return NextResponse.json({ redirect: `/${String(account.role).toLowerCase().replace("_", "-")}/dashboard` });
}
