import RoleDashboard from "@/components/RoleDashboard";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function KurikulumDashboardPage() {
  const user = await requireStaff(["kurikulum"]);
  return <RoleDashboard user={{ id: user.id, nama: user.nama, role: "kurikulum" }} />;
}
