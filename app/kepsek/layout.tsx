import { requireStaff } from "@/lib/session";
import StaffPortalShell from "@/components/StaffPortalShell";

const items = [
  { href: "/kepsek/dashboard", label: "Dashboard" },
  { href: "/kepsek/kelas", label: "Kelas" },
  { href: "/kepsek/mapel", label: "Mata Pelajaran" },
  { href: "/kepsek/asesmen", label: "Asesmen" },
  { href: "/kepsek/performa", label: "Performa Akademik" },
];

export const dynamic = "force-dynamic";

export default async function KepsekLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff(["kepsek"]);
  return (
    <StaffPortalShell user={{ nama: user.nama }} roleLabel="Kepala Sekolah" items={items}>
      {children}
    </StaffPortalShell>
  );
}
