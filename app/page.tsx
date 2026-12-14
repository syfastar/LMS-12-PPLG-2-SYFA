import Link from "next/link";

export const metadata = {
  title: "Lumina — Belajar, tumbuh, berprestasi",
  description: "Lumina adalah portal pembelajaran sekolah untuk materi, tugas, asesmen, dan kemajuan belajar.",
};

const features = [
  {
    number: "01",
    title: "Materi selalu siap",
    description: "Akses materi pelajaran dan referensi kelas dari satu ruang belajar yang tertata.",
    icon: "book",
  },
  {
    number: "02",
    title: "Tugas lebih terarah",
    description: "Lihat instruksi dan tenggat, lalu kumpulkan pekerjaan tanpa kehilangan jejak.",
    icon: "check",
  },
  {
    number: "03",
    title: "Asesmen terukur",
    description: "Kerjakan ujian dan kuis dengan alur yang jelas, lengkap dengan timer dan hasil.",
    icon: "chart",
  },
];

function BrandMark() {
  return (
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white shadow-lg shadow-brand/20" aria-hidden="true">
      L
    </span>
  );
}

function FeatureIcon({ name }: { name: string }) {
  const shared = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
    viewBox: "0 0 24 24",
    className: "h-6 w-6",
    "aria-hidden": true as const,
  };
  if (name === "book") {
    return <svg {...shared}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 5.5v16M8 7h8M8 11h7" /></svg>;
  }
  if (name === "check") {
    return <svg {...shared}><path d="M8 5H5v16h14V5h-3" /><path d="M9 3h6v4H9zM8 13l2.5 2.5L16 10" /></svg>;
  }
  return <svg {...shared}><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /><path d="M16 6h4v4" /></svg>;
}

export default function Home() {
  return (
    <main>
      <section className="lumina-hero lumina-grid relative overflow-hidden text-white">
        <div className="lumina-orb lumina-orb-one" aria-hidden="true" />
        <div className="lumina-orb lumina-orb-two" aria-hidden="true" />
        <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
          <Link href="/" className="flex items-center gap-3 rounded-lg" aria-label="Lumina, beranda">
            <BrandMark />
            <span>
              <span className="block text-lg font-bold leading-tight tracking-tight">lumina</span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.2em] text-white/55">ruang belajar</span>
            </span>
          </Link>
          <nav className="flex items-center gap-3 sm:gap-7" aria-label="Navigasi utama">
            <a href="#fitur" className="hidden text-sm text-white/70 transition hover:text-white sm:inline">Fitur</a>
            <a href="#untuk-siapa" className="hidden text-sm text-white/70 transition hover:text-white md:inline">Untuk siapa</a>
            <Link href="/login" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/50 hover:bg-white/10 sm:px-5">
              Masuk
            </Link>
          </nav>
        </header>

        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-12 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-12 lg:pb-28 lg:pt-20">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand/40 bg-brand/10 px-3 py-1.5 text-xs font-medium text-emerald-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              Satu portal untuk perjalanan belajar
            </div>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Belajar lebih fokus.
              <span className="mt-2 block text-emerald-300">Tumbuh bersama Lumina.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
              Materi, tugas, dan asesmen sekolah hadir di satu ruang belajar digital yang jelas dan mudah digunakan.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className="inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand/20 transition hover:-translate-y-0.5 hover:bg-brand-dark">
                Masuk ke Lumina <span aria-hidden="true">→</span>
              </Link>
              <a href="#fitur" className="inline-flex items-center justify-center rounded-full border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10">
                Kenali fitur
              </a>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-2"><span className="text-emerald-300">✓</span> Mudah diakses</span>
              <span className="inline-flex items-center gap-2"><span className="text-emerald-300">✓</span> Aktivitas tersimpan</span>
              <span className="inline-flex items-center gap-2"><span className="text-emerald-300">✓</span> Untuk seluruh komunitas sekolah</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:pl-5">
            <div className="absolute -inset-8 rounded-[2.5rem] bg-brand/10 blur-3xl" aria-hidden="true" />
            <div className="lumina-float relative rounded-[1.75rem] border border-white/10 bg-white/[0.07] p-3 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-4">
              <div className="rounded-[1.25rem] bg-[#f7fbfa] p-5 text-slate-900 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-dark">Ruang belajar</p>
                    <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">Semangat belajar hari ini</h2>
                    <p className="mt-1 text-sm text-slate-500">Semua yang kamu butuhkan, lebih dekat.</p>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-light text-xl" aria-hidden="true">✦</div>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-slate-100 bg-white p-4">
                    <p className="text-xs text-slate-500">Materi baru</p>
                    <p className="mt-2 text-2xl font-semibold">Belajar</p>
                    <p className="mt-1 text-xs text-slate-400">Buka materi kelasmu</p>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-white p-4">
                    <p className="text-xs text-slate-500">Agenda kelas</p>
                    <p className="mt-2 text-2xl font-semibold">Terarah</p>
                    <p className="mt-1 text-xs text-slate-400">Pantau tugas & asesmen</p>
                  </div>
                </div>
                <div className="mt-3 rounded-2xl border border-slate-100 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">Perjalanan belajarmu</p>
                    <span className="rounded-full bg-brand-light px-2.5 py-1 text-[11px] font-semibold text-brand-dark">Terus maju</span>
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-dark" aria-hidden="true">↗</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-3 text-xs"><span className="font-medium text-slate-700">Materi · Tugas · Asesmen</span><span className="text-slate-400">Satu tempat</span></div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full w-3/4 rounded-full bg-brand" /></div>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                  <span className="flex -space-x-2" aria-hidden="true">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-emerald-100 text-[10px]">S</span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-sky-100 text-[10px]">G</span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-amber-100 text-[10px]">L</span>
                  </span>
                  Dibangun untuk belajar bersama
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-2 hidden rounded-2xl border border-white/10 bg-[#102e32]/90 px-4 py-3 text-sm text-white shadow-xl backdrop-blur sm:block">
              <span className="mr-2 text-emerald-300">✦</span> Ruang tumbuh setiap hari
            </div>
          </div>
        </div>
      </section>

      <section id="fitur" className="scroll-mt-8 bg-white px-5 py-20 sm:px-8 sm:py-24 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-dark">Belajar tanpa berpindah-pindah</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Semua aktivitas belajar, lebih tertata.</h2>
            <p className="mt-4 leading-7 text-slate-600">Lumina membantu siswa dan guru fokus pada hal terpenting: proses belajar yang terus berkembang.</p>
          </div>
          <div className="mt-11 grid gap-4 md:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.number} className="group rounded-3xl border border-slate-200 bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-brand/30 hover:shadow-xl hover:shadow-slate-200/60 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand-dark transition group-hover:bg-brand group-hover:text-white">
                    <FeatureIcon name={feature.icon} />
                  </span>
                  <span className="text-xs font-semibold tracking-widest text-slate-300">{feature.number}</span>
                </div>
                <h3 className="mt-6 text-lg font-semibold text-slate-900">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="untuk-siapa" className="scroll-mt-8 bg-[#f2f8f6] px-5 py-20 sm:px-8 sm:py-24 lg:px-12">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-dark">Satu sekolah, banyak peran</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Dukungan untuk seluruh komunitas sekolah.</h2>
            <p className="mt-4 leading-7 text-slate-600">Setiap pengguna masuk ke ruang kerja sesuai perannya, dengan informasi yang relevan untuk aktivitasnya.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["Siswa", "Materi, tugas, dan asesmen"],
              ["Guru", "Kelas dan aktivitas pembelajaran"],
              ["Kepala Sekolah", "Ringkasan sekolah dan akademik"],
              ["Kurikulum", "Kelas, mapel, dan performa"],
              ["Admin", "Pengelolaan operasional sekolah"],
              ["Super Admin", "Pengaturan dan akun seluruh role"],
            ].map(([role, description]) => (
              <div key={role} className="flex items-start gap-3 rounded-2xl border border-white bg-white p-4 shadow-sm shadow-slate-200/40">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-light text-sm font-bold text-brand-dark" aria-hidden="true">✓</span>
                <div><h3 className="text-sm font-semibold text-slate-900">{role}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 rounded-[2rem] bg-brand px-6 py-9 text-white sm:px-10 sm:py-11 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-medium text-white/75">Siap memulai?</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Masuk dan lanjutkan perjalanan belajarmu.</h2>
          </div>
          <Link href="/login" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-brand-dark transition hover:-translate-y-0.5 hover:bg-emerald-50">
            Masuk ke Lumina <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white px-5 py-7 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 text-xs text-slate-500 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2"><BrandMark /><span className="font-semibold text-slate-700">Lumina</span><span>· Portal pembelajaran sekolah</span></div>
          <p>Belajar, tumbuh, berprestasi.</p>
        </div>
      </footer>
    </main>
  );
}
