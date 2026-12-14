import { requireStaff } from "@/lib/session";
import { getPengumpulan } from "@/lib/admin";
import Topbar from "@/components/Topbar";
import PenilaianList from "@/components/PenilaianList";

export const dynamic = "force-dynamic";

export default async function GuruPenilaianPage() {
  const user = await requireStaff(["guru"]);
  const items = await getPengumpulan();
  return (
    <div>
      <Topbar section="Penilaian Tugas" siswa={user} roleLabel="Guru" />
      <main className="p-8">
        <h1 className="mb-1 text-2xl font-semibold">Penilaian Tugas</h1>
        <p className="mb-6 text-gray-500">Lihat jawaban siswa dan beri nilai 0–100.</p>
        <PenilaianList initialItems={items} />
      </main>
    </div>
  );
}
