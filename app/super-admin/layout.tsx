import { requireStaff } from "@/lib/session";
import StaffPortalShell from "@/components/StaffPortalShell";

const items = [
  { href: "/super-admin/dashboard", label: "Dashboard" },
  { href: "/super-admin/accounts", label: "Kelola Semua Akun" },
  { href: "/super-admin/buat-kelas", label: "Buat Kelas" },
  { href: "/super-admin/kelas", label: "Kelas" },
  { href: "/super-admin/rombel", label: "Rombel" },
  { href: "/super-admin/jurusan", label: "Jurusan" },
  { href: "/super-admin/mapel", label: "Mata Pelajaran" },
  { href: "/super-admin/performa", label: "Performa Akademik" },
  { href: "/super-admin/materi", label: "Materi" },
  { href: "/super-admin/tugas", label: "Tugas" },
  { href: "/super-admin/asesmen", label: "Asesmen" },
];

export const dynamic = "force-dynamic";

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff(["super_admin"]);
  return (
    <StaffPortalShell user={{ nama: user.nama }} roleLabel="Super Admin" items={items}>
      {children}
    </StaffPortalShell>
  );
}
