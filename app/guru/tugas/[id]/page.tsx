import { requireStaff } from "@/lib/session";
import StaffTaskDetailPage from "@/components/StaffTaskDetailPage";

export const dynamic = "force-dynamic";

export default async function GuruTaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["guru"]);
  const { id } = await params;
  return <StaffTaskDetailPage id={id} />;
}
