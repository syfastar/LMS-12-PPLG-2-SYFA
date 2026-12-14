import { NextResponse } from "next/server";
import { COOKIE, sessionCookieOptions } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, "", sessionCookieOptions(0));
  return res;
}
