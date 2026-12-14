import { NextResponse } from "next/server";
import { getCurrentSiswa } from "@/lib/currentSiswa";
import { getDashboard } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const siswa = await getCurrentSiswa();
  if (!siswa) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const d = await getDashboard(siswa);
  return NextResponse.json({
    siswa: {
      nama: siswa.nama,
      nis: siswa.nis,
      kelas: siswa.kelas,
      jurusan: siswa.jurusan,
      status: siswa.status,
      semester: siswa.semester,
    },
    ringkasan: {
      materiTersedia: d.materiTersedia,
      tugasAktif: d.tugasAktif,
      ujianTersedia: d.ujianTersedia,
      rataRataNilai: d.rataRataNilai,
    },
    tugasTerbaru: d.tugasTerbaru,
    ujian: d.ujian,
  });
}
