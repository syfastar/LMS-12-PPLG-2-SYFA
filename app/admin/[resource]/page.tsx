import { requireStaff } from "@/lib/session";
import StaffResourcePage from "@/components/StaffResourcePage";

export const dynamic = "force-dynamic";

export default async function ResourcePage(props) {
  const params = await props.params; // Promise sejak Next 15
  await requireStaff(["admin"]);
  return <StaffResourcePage resource={params.resource} />;
}
