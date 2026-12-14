import { requireStaff } from "@/lib/session";
import StaffPortalShell from "@/components/StaffPortalShell";

export const dynamic = "force-dynamic";

const items = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/accounts", label: "Kelola Akun Siswa & Guru" },
  { href: "/admin/kelas", label: "Kelas & Struktur" },
  { href: "/admin/mapel", label: "Mata Pelajaran" },
  { href: "/admin/performa", label: "Performa Akademik" },
  { href: "/admin/materi", label: "Materi" },
  { href: "/admin/tugas", label: "Tugas" },
  { href: "/admin/asesmen", label: "Asesmen" },
];

export default async function AdminLayout({ children }) {
  const user = await requireStaff(["admin"]);
  return (
    <StaffPortalShell user={{ nama: user.nama }} roleLabel="Admin" items={items}>
      {children}
    </StaffPortalShell>
  );
}
