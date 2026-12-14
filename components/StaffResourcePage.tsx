import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { getResource, listRows, loadRefOptions, serializeResource } from "@/lib/resources";
import Topbar from "@/components/Topbar";
import ResourceManager from "@/components/ResourceManager";
import PrismaResourceTable from "@/components/PrismaResourceTable";
import { getPrismaResourcePage, modernResourcePermissions } from "@/lib/prismaResourcePage";
import prisma from "@/lib/prisma";
import PrismaContentManager from "@/components/PrismaContentManager";

export default async function StaffResourcePage({ resource }: { resource: string }) {
  const user = await requireStaff();
  if (typeof user.id === "string") {
    const data = await getPrismaResourcePage(resource, { id: user.id, role: user.role });
    if (!data) notFound();
    const canCreateContent = ["materi", "tugas", "asesmen"].includes(resource) &&
      ["admin", "super_admin", "guru"].includes(user.role);
    const canReadContent = modernResourcePermissions[user.role]?.includes(resource) || false;
    let options = { classes: [], subjects: [] };
    if (canCreateContent && canReadContent) {
      const assignments = user.role === "guru"
        ? await prisma.kelasGuruMapel.findMany({ where: { guruId: user.id }, select: { kelasId: true, mapelId: true } })
        : [];
      const [classes, subjects] = await Promise.all([
        prisma.kelas.findMany({
          where: user.role === "guru" ? { id: { in: assignments.map((item) => item.kelasId) } } : {},
          select: { id: true, judul: true },
          orderBy: { judul: "asc" },
        }),
        prisma.mapel.findMany({
          where: user.role === "guru" ? { id: { in: assignments.map((item) => item.mapelId) } } : {},
          select: { id: true, nama: true },
          orderBy: { nama: "asc" },
        }),
      ]);
      options = {
        classes: classes.map((item) => ({ id: item.id, label: item.judul })),
        subjects: subjects.map((item) => ({ id: item.id, label: item.nama })),
      };
    }
    return (
      <div>
        <Topbar section={data.title} siswa={user} roleLabel={user.role.replace("_", " ")} />
        <main className="p-6 md:p-8">
          {canCreateContent && <PrismaContentManager resource={resource as "materi" | "tugas" | "asesmen"} {...options} />}
          <PrismaResourceTable data={data} />
        </main>
      </div>
    );
  }

  const legacyResource = getResource(resource);
  if (!legacyResource || !legacyResource.roles.includes(user.role)) notFound();
  const [rows, refOptions] = await Promise.all([listRows(legacyResource), loadRefOptions(legacyResource)]);
  return (
    <div>
      <Topbar section={legacyResource.label} siswa={user} roleLabel={user.role} />
      <div className="p-8">
        <h1 className="mb-1 text-2xl font-semibold">{legacyResource.label}</h1>
        <p className="mb-6 text-gray-500">{legacyResource.description}</p>
        <ResourceManager resource={serializeResource(legacyResource)} initialRows={rows} refOptions={refOptions} />
      </div>
    </div>
  );
}
