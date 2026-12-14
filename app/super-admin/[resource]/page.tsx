import StaffResourcePage from "@/components/StaffResourcePage";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SuperAdminResourcePage({ params }: { params: Promise<{ resource: string }> }) {
  await requireStaff(["super_admin"]);
  const { resource } = await params;
  return <StaffResourcePage resource={resource} />;
}
