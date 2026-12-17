import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { getResource, listRows, loadRefOptions, serializeResource } from "@/lib/resources";
import ResourceManager from "@/components/ResourceManager";
import PrismaResourceTable from "@/components/PrismaResourceTable";
import PrismaClassCards from "@/components/PrismaClassCards";
import { getPrismaResourcePage, modernResourcePermissions } from "@/lib/prismaResourcePage";
import prisma from "@/lib/prisma";
import PrismaContentDialog from "@/components/PrismaContentDialog";
import PrismaPerformancePage from "@/components/PrismaPerformancePage";
import PrismaSubjectsManager from "@/components/PrismaSubjectsManager";
import PrismaContentLibrary from "@/components/PrismaContentLibrary";

export default async function StaffResourcePage({ resource }: { resource: string }) {
  const user = await requireStaff();
  if (typeof user.id === "string") {
    if (!modernResourcePermissions[user.role]?.includes(resource)) notFound();
    if (resource === "performa") return <PrismaPerformancePage user={{ id: user.id, role: user.role }} />;
    if (resource === "mapel") {
      const subjects = await prisma.mapel.findMany({
        include: { _count: { select: { kelasGuruMapel: true, asesmen: true, tugas: true, materi: true } } },
        orderBy: { nama: "asc" },
      });
      return <PrismaSubjectsManager initialSubjects={subjects.map((subject) => ({
        id: subject.id,
        nama: subject.nama,
        assignments: subject._count.kelasGuruMapel,
        usage: subject._count.asesmen + subject._count.tugas + subject._count.materi,
      }))} />;
    }
    const data = await getPrismaResourcePage(resource, { id: user.id, role: user.role });
    if (!data) notFound();
    if (resource === "kelas") {
      return <PrismaClassCards rows={data.rows as Array<{
        Kelas: string;
        Rombel: string;
        Siswa: number;
        "Penugasan Guru/Mapel": number;
        Detail: string;
      }>} />;
    }
    const canCreateContent = ["materi", "tugas", "asesmen"].includes(resource) &&
      ["admin", "super_admin", "guru"].includes(user.role);
    const canReadContent = modernResourcePermissions[user.role]?.includes(resource) || false;
    let options: {
      classes: Array<{ id: string; label: string }>;
      subjects: Array<{ id: string; label: string }>;
      teacherAssignments: Array<{ kelasId: string; mapelId: string }>;
    } = { classes: [], subjects: [], teacherAssignments: [] };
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
        teacherAssignments: assignments,
      };
    }
    return (
      <main className="p-6 md:p-8">
        {canCreateContent && (
          <PrismaContentDialog
            resource={resource as "materi" | "tugas" | "asesmen"}
            {...options}
            mapelRequired={user.role === "guru"}
          />
        )}
        {["materi", "tugas", "asesmen"].includes(resource) && (
          <PrismaContentLibrary
            resource={resource as "materi" | "tugas" | "asesmen"}
            title={data.title}
            rows={data.rows as Array<Record<string, string | number>>}
            classes={options.classes}
          />
        )}
        {!["materi", "tugas", "asesmen"].includes(resource) && <PrismaResourceTable data={data} />}
      </main>
    );
  }

  const legacyResource = getResource(resource);
  if (!legacyResource || !legacyResource.roles.includes(user.role)) notFound();
  const [rows, refOptions] = await Promise.all([listRows(legacyResource), loadRefOptions(legacyResource)]);
  return (
    <div className="p-8">
      <h1 className="mb-1 text-2xl font-semibold">{legacyResource.label}</h1>
      <p className="mb-6 text-gray-500">{legacyResource.description}</p>
      <ResourceManager resource={serializeResource(legacyResource)} initialRows={rows} refOptions={refOptions} />
    </div>
  );
}
