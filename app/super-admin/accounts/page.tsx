import { requireStaff } from "@/lib/session";
import PrismaAccountsPage from "@/components/PrismaAccountsPage";

export const dynamic = "force-dynamic";

export default async function SuperAdminAccountsPage() {
  await requireStaff(["super_admin"]);
  return <PrismaAccountsPage role="super_admin" />;
}
