import { redirect } from "next/navigation";
import { getSessionUser, homePathFor } from "@/lib/session";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Masuk - Lumina" };

export default async function LoginPage() {
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    user = null; // database belum siap: tetap tampilkan form login
  }
  if (user) redirect(homePathFor(user));

  return <LoginForm showDemo={process.env.NODE_ENV !== "production"} />;
}
