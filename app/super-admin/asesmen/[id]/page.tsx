import { requireStaff } from "@/lib/session";
import StaffAssessmentDetailPage from "@/components/StaffAssessmentDetailPage";

export const dynamic = "force-dynamic";

export default async function SuperAdminAssessmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["super_admin"]);
  const { id } = await params;
  return <StaffAssessmentDetailPage id={id} />;
}
