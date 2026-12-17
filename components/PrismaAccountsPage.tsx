import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/session";
import AccountsManager from "@/components/AccountsManager";

export default async function PrismaAccountsPage({ role }: { role: "admin" | "super_admin" }) {
  const user = await requireStaff([role]);
  const users = await prisma.user.findMany({
    where: role === "admin" || role === "super_admin"
      ? { role: { in: ["SISWA", "GURU"] } }
      : {},
    select: {
      id: true,
      nama: true,
      email: true,
      nis: true,
      nip: true,
      role: true,
      status: true,
      createdAt: true,
      jenisKelamin: true,
      kelasReferensiId: true,
      kelasReferensi: {
        select: {
          id: true,
          label: true,
          jurusan: { select: { id: true, nama: true } },
          kelas: { select: { id: true, judul: true } },
        },
      },
      kelasGuruMapel: {
        select: {
          kelasId: true,
          mapelId: true,
          kelas: { select: { id: true, judul: true, kelasReferensi: { select: { label: true } } } },
          mapel: { select: { nama: true } },
        },
      },
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  const rombels = await prisma.kelasReferensi.findMany({
    select: {
      id: true,
      label: true,
      jenjang: true,
      jurusanId: true,
      jurusan: { select: { nama: true } },
      kelas: { select: { id: true, judul: true } },
    },
    orderBy: [{ jenjang: "asc" }, { tingkat: "asc" }, { rombel: "asc" }],
  });
  const subjects = await prisma.mapel.findMany({
    select: { id: true, nama: true },
    orderBy: { nama: "asc" },
  });
  return (
    <main className="p-6 md:p-8">
      <h1 className="mb-1 text-2xl font-semibold">{role === "admin" ? "Kelola Akun Siswa & Guru" : "Kelola Akun Siswa & Guru"}</h1>
      <p className="mb-6 text-gray-500">
        {role === "admin"
          ? "Admin hanya dapat mengelola akun Siswa dan Guru."
          : "Super Admin hanya membuat dan mengelola akun Siswa dan Guru. Akun staf bersifat private dan dikelola langsung dari database."}
      </p>
      <AccountsManager
        initialUsers={users.map((account) => ({ ...account, createdAt: account.createdAt.toISOString() }))}
        availableRombels={rombels.map((rombel) => ({
          id: rombel.id,
          label: rombel.label,
          jenjang: rombel.jenjang,
          jurusanId: rombel.jurusanId,
          jurusan: rombel.jurusan?.nama || null,
          kelas: rombel.kelas?.judul || null,
          kelasId: rombel.kelas?.id || null,
        }))}
        availableSubjects={subjects}
        allowPrivilegedRoles={false}
        currentUserId={String(user.id)}
      />
      <p className="mt-4 text-xs text-gray-500">Akun yang sedang login: {user.nama}</p>
    </main>
  );
}
