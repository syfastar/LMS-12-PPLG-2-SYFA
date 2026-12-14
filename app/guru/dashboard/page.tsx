import RoleDashboard from "@/components/RoleDashboard";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function GuruDashboardPage() {
  const user = await requireStaff(["guru"]);
  return <RoleDashboard user={{ id: user.id, nama: user.nama, role: "guru" }} />;
}
