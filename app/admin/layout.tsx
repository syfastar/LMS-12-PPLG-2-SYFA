import { requireStaff } from "@/lib/session";
import StaffPortalShell from "@/components/StaffPortalShell";

export const dynamic = "force-dynamic";

const items = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/accounts", label: "Kelola Akun Siswa & Guru" },
  { href: "/admin/buat-kelas", label: "Buat Kelas" },
  { href: "/admin/kelas", label: "Kelas" },
  { href: "/admin/rombel", label: "Rombel" },
  { href: "/admin/jurusan", label: "Jurusan" },
  { href: "/admin/mapel", label: "Mata Pelajaran" },
  { href: "/admin/performa", label: "Performa Akademik" },
];

export default async function AdminLayout({ children }) {
  const user = await requireStaff(["admin"]);
  return (
    <StaffPortalShell user={{ nama: user.nama }} roleLabel="Admin" items={items}>
      {children}
    </StaffPortalShell>
  );
}
