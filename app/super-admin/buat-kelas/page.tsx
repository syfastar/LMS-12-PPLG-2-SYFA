import { requireStaff } from "@/lib/session";
import PrismaClassesPage from "@/components/PrismaClassesPage";

export const dynamic = "force-dynamic";

export default async function CreateClassesPage() {
  await requireStaff(["super_admin"]);
  return <PrismaClassesPage role="super_admin" view="buat-kelas" />;
}
