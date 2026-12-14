import { requireStaff } from "@/lib/session";
import PrismaAccountsPage from "@/components/PrismaAccountsPage";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  await requireStaff(["admin"]);
  return <PrismaAccountsPage role="admin" />;
}
