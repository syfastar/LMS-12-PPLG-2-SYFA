import StaffResourcePage from "@/components/StaffResourcePage";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function KepsekResourcePage({ params }: { params: Promise<{ resource: string }> }) {
  await requireStaff(["kepsek"]);
  const { resource } = await params;
  return <StaffResourcePage resource={resource} />;
}
