import { requireStaff } from "@/lib/session";
import PrismaClassesPage from "@/components/PrismaClassesPage";

export const dynamic = "force-dynamic";

export default async function CreateClassesPage() {
  await requireStaff(["admin"]);
  return <PrismaClassesPage role="admin" view="buat-kelas" />;
}
