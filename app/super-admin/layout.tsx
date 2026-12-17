import { requireStaff } from "@/lib/session";
import StaffPortalShell from "@/components/StaffPortalShell";

const items = [
  { href: "/super-admin/dashboard", label: "Dashboard" },
  { href: "/super-admin/accounts", label: "Kelola Akun Siswa & Guru" },
  { href: "/super-admin/kelas", label: "Kelas" },
  { href: "/super-admin/rombel", label: "Kelas & Rombel" },
  { href: "/super-admin/mapel", label: "Mata Pelajaran" },
  { href: "/super-admin/performa", label: "Performa Akademik" },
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
