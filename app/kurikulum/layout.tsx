import { requireStaff } from "@/lib/session";
import StaffPortalShell from "@/components/StaffPortalShell";

const items = [
  { href: "/kurikulum/dashboard", label: "Dashboard" },
  { href: "/kurikulum/kelas", label: "Kelas" },
  { href: "/kurikulum/mapel", label: "Mata Pelajaran" },
  { href: "/kurikulum/asesmen", label: "Asesmen" },
  { href: "/kurikulum/performa", label: "Performa Akademik" },
];

export const dynamic = "force-dynamic";

export default async function KurikulumLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff(["kurikulum"]);
  return (
    <StaffPortalShell user={{ nama: user.nama }} roleLabel="Kurikulum" items={items}>
      {children}
    </StaffPortalShell>
  );
}
