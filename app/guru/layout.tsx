import { requireStaff } from "@/lib/session";
import StaffPortalShell from "@/components/StaffPortalShell";

const items = [
  { href: "/guru/dashboard", label: "Dashboard" },
  { href: "/guru/kelas", label: "Kelas & Rombel Saya" },
  { href: "/guru/materi", label: "Materi" },
  { href: "/guru/tugas", label: "Tugas" },
  { href: "/guru/penilaian", label: "Penilaian Tugas" },
  { href: "/guru/asesmen", label: "Asesmen" },
  { href: "/guru/performa", label: "Performa Akademik" },
];

export const dynamic = "force-dynamic";

export default async function GuruLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff(["guru"]);
  return (
    <StaffPortalShell user={{ nama: user.nama }} roleLabel="Guru" items={items}>
      {children}
    </StaffPortalShell>
  );
}
