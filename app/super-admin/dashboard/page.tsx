import RoleDashboard from "@/components/RoleDashboard";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SuperAdminDashboardPage() {
  const user = await requireStaff(["super_admin"]);
  return <RoleDashboard user={{ id: user.id, nama: user.nama, role: "super_admin" }} />;
}
