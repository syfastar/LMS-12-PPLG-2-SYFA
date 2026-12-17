import { requireSiswa } from "@/lib/session";
import PrismaPerformancePage from "@/components/PrismaPerformancePage";

export const dynamic = "force-dynamic";

export default async function StudentPerformancePage() {
  const user = await requireSiswa();
  return <PrismaPerformancePage user={{ id: String(user.id), role: "siswa" }} />;
}
