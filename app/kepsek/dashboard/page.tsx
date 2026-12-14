import RoleDashboard from "@/components/RoleDashboard";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function KepsekDashboardPage() {
  const user = await requireStaff(["kepsek"]);
  return <RoleDashboard user={{ id: user.id, nama: user.nama, role: "kepsek" }} />;
}
