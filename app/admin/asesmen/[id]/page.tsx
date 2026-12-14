import { requireStaff } from "@/lib/session";
import StaffAssessmentDetailPage from "@/components/StaffAssessmentDetailPage";

export const dynamic = "force-dynamic";

export default async function AdminAssessmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["admin"]);
  const { id } = await params;
  return <StaffAssessmentDetailPage id={id} />;
}
