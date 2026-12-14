type DashboardData = Awaited<ReturnType<typeof import("@/lib/prismaDashboard").getPrismaDashboard>>;

const roleLabels: Record<string, string> = {
  admin: "Admin",
  super_admin: "Super Admin",
  kepsek: "Kepala Sekolah",
  kurikulum: "Kurikulum",
  guru: "Guru",
  siswa: "Siswa",
};

export default function PrismaDashboard({ user, data }: { user: { nama: string; role: string }; data: DashboardData }) {
  return (
    <div>
      <header className="border-b bg-white px-6 py-4 md:px-8">
        <p className="text-sm text-gray-500">Lumina / Dashboard</p>
        <p className="mt-1 font-medium">{user.nama} <span className="text-gray-500">· {roleLabels[user.role]}</span></p>
      </header>
      <main className="p-6 md:p-8">
        <h1 className="mb-1 text-2xl font-semibold">Dashboard {roleLabels[user.role]}</h1>
        <p className="mb-6 text-gray-500">Ringkasan dari data Lumina yang dapat diakses akun ini.</p>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan">
          {data.cards.map((card) => (
            <article key={card.label} className="rounded-xl border bg-white p-4">
              <p className="text-sm text-gray-500">{card.label}</p>
              <p className="mt-2 text-2xl font-semibold">{card.value}</p>
            </article>
          ))}
        </section>
        {data.links.length > 0 && (
          <nav className="mt-6 flex flex-wrap gap-3" aria-label="Aksi cepat">
            {data.links.map((link) => (
              <a key={link.href} href={link.href} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
                {link.label}
              </a>
            ))}
          </nav>
        )}
      </main>
    </div>
  );
}
