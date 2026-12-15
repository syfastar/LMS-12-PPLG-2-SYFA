import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CreateClassesPage() {
  await requireStaff(["admin"]);
  redirect("/admin/rombel#buat-kelas");
}
