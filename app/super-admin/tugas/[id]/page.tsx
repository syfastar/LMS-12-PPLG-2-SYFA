import { requireStaff } from "@/lib/session";
import StaffTaskDetailPage from "@/components/StaffTaskDetailPage";

export const dynamic = "force-dynamic";

export default async function SuperAdminTaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["super_admin"]);
  const { id } = await params;
  return <StaffTaskDetailPage id={id} />;
}
