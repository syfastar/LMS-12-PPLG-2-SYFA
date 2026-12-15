import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CreateClassesPage() {
  await requireStaff(["super_admin"]);
  redirect("/super-admin/rombel#buat-kelas");
}
