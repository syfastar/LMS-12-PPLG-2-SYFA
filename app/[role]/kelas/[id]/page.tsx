import { notFound } from "next/navigation";
import PrismaClassDetailPage from "@/components/PrismaClassDetailPage";

const roles = new Set(["admin", "super-admin", "guru", "kepsek", "kurikulum", "siswa"]);

export default async function ClassDetailRoute({
  params,
}: {
  params: Promise<{ role: string; id: string }>;
}) {
  const { role, id } = await params;
  if (!roles.has(role)) notFound();
  return <PrismaClassDetailPage classId={id} />;
}
