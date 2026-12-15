import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MajorsPage() {
  await requireStaff(["admin"]);
  redirect("/admin/rombel#jurusan");
}
