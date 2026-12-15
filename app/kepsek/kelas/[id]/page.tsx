import PrismaClassDetailPage from "@/components/PrismaClassDetailPage";

export default async function PrincipalClassDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PrismaClassDetailPage classId={id} />;
}
