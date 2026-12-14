import { requireStaff } from "@/lib/session";
import StaffAssessmentDetailPage from "@/components/StaffAssessmentDetailPage";

export const dynamic = "force-dynamic";

export default async function KurikulumAssessmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["kurikulum"]);
  const { id } = await params;
  return <StaffAssessmentDetailPage id={id} />;
}
