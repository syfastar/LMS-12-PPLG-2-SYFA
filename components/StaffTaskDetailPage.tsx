import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import prisma from "@/lib/prisma";
import Topbar from "@/components/Topbar";
import PrismaTaskDetail from "@/components/PrismaTaskDetail";

export default async function StaffTaskDetailPage({ id }: { id: string }) {
  const user = await requireStaff();
  const portal = user.role === "super_admin" ? "/super-admin" : `/${user.role}`;
  if (typeof user.id !== "string") redirect(`${portal}/tugas`);
  const task = await prisma.tugas.findUnique({
    where: { id },
    include: {
      submission: {
        include: { actor: { select: { id: true, nama: true, role: true } } },
        orderBy: { submittedAt: "desc" },
      },
    },
  });
  if (!task) notFound();
  if (user.role === "guru" && task.guruId !== user.id) notFound();
  if (!["admin", "super_admin", "guru", "kepsek", "kurikulum"].includes(user.role)) notFound();

  const mySubmission = task.submission.find((item) => item.actorId === user.id);
  const mappedSubmissions = task.submission.map((item) => ({
    id: item.id, actor: item.actor.nama, role: item.actor.role, status: item.status,
    jawaban: item.jawabanText, submittedAt: item.submittedAt?.toISOString() || null, nilai: item.nilai,
  }));
  const existing = mySubmission ? {
    id: mySubmission.id,
    actor: mySubmission.actor.nama,
    role: mySubmission.actor.role,
    status: mySubmission.status,
    jawaban: mySubmission.jawabanText,
    submittedAt: mySubmission.submittedAt?.toISOString() || null,
    nilai: mySubmission.nilai,
  } : null;

  return (
    <div>
      <Topbar section="Detail Tugas" siswa={user} roleLabel={user.role.replace("_", " ")} />
      <main className="p-6 md:p-8">
        <PrismaTaskDetail taskId={task.id} title={task.judul} description={task.isi}
          canAttempt={user.role === "admin" || user.role === "super_admin"}
          actorRole={user.role.toUpperCase()}
          submitUrl={`${user.role === "super_admin" ? "/api/super-admin" : "/api/admin"}/tugas/${task.id}/submit`}
          existingSubmission={existing} submissions={mappedSubmissions} />
      </main>
    </div>
  );
}
