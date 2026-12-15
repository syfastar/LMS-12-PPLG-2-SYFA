import { requireStaff } from "@/lib/session";
import PrismaClassesPage from "@/components/PrismaClassesPage";

export const dynamic = "force-dynamic";

export default async function MajorsPage() {
  await requireStaff(["admin"]);
  return <PrismaClassesPage role="admin" view="jurusan" />;
}
