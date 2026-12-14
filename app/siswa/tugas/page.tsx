import { requireSiswa } from "@/lib/session";
import { getTugas } from "@/lib/queries";
import Topbar from "@/components/Topbar";
import TugasList from "@/components/TugasList";
import PrismaTaskList from "@/components/PrismaTaskList";
import { getPrismaStudentTasks, isModernPrismaId } from "@/lib/prismaLearning";

export const dynamic = "force-dynamic";

export default async function TugasPage() {
  const siswa = await requireSiswa();
  if (isModernPrismaId(siswa.id)) {
    const tasks = await getPrismaStudentTasks(siswa.id);
    return (
      <div>
        <Topbar section="Tugas" siswa={siswa} />
        <main className="p-6 md:p-8">
          <h1 className="mb-1 text-2xl font-semibold">Tugas Saya</h1>
          <p className="mb-6 text-gray-500">Tugas dipublikasikan untuk kelas atau akses akunmu.</p>
          <PrismaTaskList initialTasks={tasks} />
        </main>
      </div>
    );
  }
  const tugasList = await getTugas(siswa);

  return (
    <div>
      <Topbar section="Assignments" siswa={siswa} />
      <div className="p-8">
        <h1 className="text-2xl font-semibold mb-1">Tugas Saya</h1>
        <p className="text-gray-500 mb-6">Kerjakan dan kumpulkan tugas tepat waktu</p>
        <TugasList initialTugas={tugasList} />
      </div>
    </div>
  );
}
