import PrismaDashboard from "@/components/PrismaDashboard";
import Topbar from "@/components/Topbar";
import { getAdminStats } from "@/lib/admin";
import { formatTanggalJam } from "@/lib/format";
import { getPrismaDashboard } from "@/lib/prismaDashboard";

export default async function RoleDashboard({
  user,
}: {
  user: { id: string | number; nama: string; role: "super_admin" | "kepsek" | "kurikulum" | "guru" };
}) {
  if (typeof user.id !== "string") {
    if (user.role === "guru") {
      const stats = await getAdminStats();
      const cards = [
        { label: "Siswa Aktif", value: stats.siswa },
        { label: "Materi", value: stats.materi },
        { label: "Tugas", value: stats.tugas },
        { label: "Ujian & Kuis", value: stats.ujian },
        { label: "Menunggu Nilai", value: stats.menunggu },
      ];
      return (
        <div>
          <Topbar section="Dashboard" siswa={user} roleLabel="Guru" />
          <main className="p-6 md:p-8">
            <h1 className="mb-1 text-2xl font-semibold">Dashboard Guru</h1>
            <p className="mb-6 text-gray-500">Selamat datang, {user.nama}</p>
            <section className="grid grid-cols-2 gap-4 md:grid-cols-5">
              {cards.map((card) => (
                <article key={card.label} className="rounded-xl border bg-white p-4">
                  <p className="text-sm text-gray-500">{card.label}</p>
                  <p className="mt-2 text-2xl font-semibold">{card.value}</p>
                </article>
              ))}
            </section>
            <section className="mt-6 overflow-x-auto rounded-xl border bg-white">
              <h2 className="border-b px-4 py-3 font-semibold">Pengumpulan Tugas Terbaru</h2>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-gray-400">
                  <tr><th className="px-4 py-2">SISWA</th><th className="px-4 py-2">TUGAS</th><th className="px-4 py-2">DIKUMPULKAN</th><th className="px-4 py-2">NILAI</th></tr>
                </thead>
                <tbody>
                  {stats.terbaru.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="px-4 py-3">{item.siswa}</td>
                      <td className="px-4 py-3">{item.tugas}</td>
                      <td className="px-4 py-3">{formatTanggalJam(item.dikumpulkanPada)}</td>
                      <td className="px-4 py-3">{item.nilai ?? "Belum dinilai"}</td>
                    </tr>
                  ))}
                  {stats.terbaru.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-400">Belum ada tugas yang dikumpulkan.</td></tr>}
                </tbody>
              </table>
            </section>
          </main>
        </div>
      );
    }
    return (
      <main className="p-8">
        <h1 className="text-2xl font-semibold">Dashboard {user.role.replace("_", " ")}</h1>
        <p className="mt-2 text-gray-600">Akun role ini belum terhubung ke database Prisma.</p>
      </main>
    );
  }
  const data = await getPrismaDashboard({ id: user.id, role: user.role });
  return <PrismaDashboard user={{ nama: user.nama, role: user.role }} data={data} />;
}
