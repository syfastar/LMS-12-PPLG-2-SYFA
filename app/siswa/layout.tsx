import { requireSiswa } from "@/lib/session";
import Sidebar from "@/components/Sidebar";

export const dynamic = "force-dynamic";

export default async function SiswaLayout({ children }) {
  const siswaDoc = await requireSiswa();
  const siswa = siswaDoc
    ? { nama: siswaDoc.nama, nis: siswaDoc.nis }
    : null;

  return (
    <Sidebar siswa={siswa}>{children}</Sidebar>
  );
}
