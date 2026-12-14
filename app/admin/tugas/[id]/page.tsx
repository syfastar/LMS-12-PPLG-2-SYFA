import { requireStaff } from "@/lib/session";
import StaffTaskDetailPage from "@/components/StaffTaskDetailPage";

export const dynamic = "force-dynamic";

export default async function AdminTaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["admin"]);
  const { id } = await params;
  return <StaffTaskDetailPage id={id} />;
}
