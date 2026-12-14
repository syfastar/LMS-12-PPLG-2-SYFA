import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { getAdminOverview } from "@/lib/admin";
import Topbar from "@/components/Topbar";
import PrismaDashboard from "@/components/PrismaDashboard";
import { getPrismaDashboard } from "@/lib/prismaDashboard";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireStaff(["admin"]);
  if (typeof user.id === "string") {
    const data = await getPrismaDashboard({ id: user.id, role: user.role });
    return <PrismaDashboard user={{ nama: user.nama, role: user.role }} data={data} />;
  }
  return <AdminOverview user={user} roleLabel="Admin" />;
}

async function AdminOverview({ user, roleLabel }) {
  const o = await getAdminOverview();
  const cards = [
    { label: "Siswa Aktif", value: o.siswaAktif, hint: "Bisa login", icon: "🎓" },
    { label: "Siswa Nonaktif", value: o.siswaNonaktif, hint: "Tidak bisa login", icon: "⏸" },
    { label: "Guru", value: o.guru, hint: "Akun guru", icon: "👤" },
    { label: "Kelas", value: o.kelas, hint: "Kelas terdaftar", icon: "🏫" },
  ];

  return (
    <div>
      <Topbar section="Dashboard" siswa={user} roleLabel={roleLabel} />
      <div className="p-8">
        <h1 className="text-2xl font-semibold mb-1">Dashboard {roleLabel}</h1>
        <p className="text-gray-500 mb-6">Selamat datang, {user.nama}</p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {cards.map((c) => (
            <div key={c.label} className="bg-white rounded-xl border p-4">
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                <span>{c.icon}</span> {c.label}
              </div>
              <p className="text-2xl font-semibold">{c.value}</p>
              <p className="text-xs text-gray-400">{c.hint}</p>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border">
            <p className="font-semibold px-4 py-3 border-b">Siswa Aktif per Kelas</p>
            <table className="w-full text-sm">
              <tbody>
                {o.perKelas.map((k) => (
                  <tr key={k.kelas} className="border-t first:border-t-0">
                    <td className="px-4 py-3">{k.kelas}</td>
                    <td className="px-4 py-3 text-right text-gray-500">{k.jumlah} siswa</td>
                  </tr>
                ))}
                {o.perKelas.length === 0 && (
                  <tr>
                    <td className="px-4 py-6 text-center text-gray-400">Belum ada siswa.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border p-4">
            <p className="font-semibold mb-3">Kelola Data</p>
            <div>
              <Link
                href="/admin/accounts"
                className="block bg-brand-light text-brand-dark text-sm px-4 py-3 rounded-lg hover:bg-brand/20"
              >
                Kelola Akun Siswa & Guru →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
