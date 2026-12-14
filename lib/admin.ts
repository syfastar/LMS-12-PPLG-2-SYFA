import { query, queryOne } from "./db";
import { toId } from "./resources";

const iso = (d) => (d ? new Date(d).toISOString() : null);

export async function getAdminStats() {
  const r = await queryOne(
    `SELECT
       (SELECT COUNT(*) FROM siswa WHERE status = 'Aktif') AS siswa,
       (SELECT COUNT(*) FROM materi) AS materi,
       (SELECT COUNT(*) FROM tugas) AS tugas,
       (SELECT COUNT(*) FROM ujian) AS ujian,
       (SELECT COUNT(*) FROM submission WHERE status = 'Sudah Dikumpulkan' AND nilai IS NULL) AS menunggu`
  );
  const terbaru = await query(
    `SELECT s.id, si.nama AS siswa, t.judul AS tugas, s.dikumpulkan_pada, s.nilai
     FROM submission s
     JOIN siswa si ON si.id = s.siswa_id
     JOIN tugas t ON t.id = s.tugas_id
     WHERE s.status = 'Sudah Dikumpulkan'
     ORDER BY s.dikumpulkan_pada DESC, s.id DESC
     LIMIT 5`
  );
  return {
    siswa: Number(r.siswa),
    materi: Number(r.materi),
    tugas: Number(r.tugas),
    ujian: Number(r.ujian),
    menunggu: Number(r.menunggu),
    terbaru: terbaru.map((x) => ({
      id: String(x.id),
      siswa: x.siswa,
      tugas: x.tugas,
      dikumpulkanPada: iso(x.dikumpulkan_pada),
      nilai: x.nilai ?? null,
    })),
  };
}

export async function getPengumpulan() {
  const rows = await query(
    `SELECT s.id, s.isi_jawaban, s.nilai, s.dikumpulkan_pada, s.berkas_id, b.nama_file,
            si.nama AS siswa_nama, si.nis, si.kelas,
            t.id AS tugas_id, t.judul AS tugas_judul, t.mata_pelajaran
     FROM submission s
     JOIN siswa si ON si.id = s.siswa_id
     JOIN tugas t ON t.id = s.tugas_id
     LEFT JOIN berkas b ON b.id = s.berkas_id
     WHERE s.status = 'Sudah Dikumpulkan'
     ORDER BY s.dikumpulkan_pada DESC, s.id DESC`
  );
  return rows.map((x) => ({
    id: String(x.id),
    siswaNama: x.siswa_nama,
    nis: x.nis,
    kelas: x.kelas,
    tugasId: String(x.tugas_id),
    tugasJudul: x.tugas_judul,
    mataPelajaran: x.mata_pelajaran,
    isiJawaban: x.isi_jawaban || "",
    berkasUrl: x.berkas_id ? `/api/berkas/${x.berkas_id}` : null,
    berkasNama: x.nama_file || null,
    dikumpulkanPada: iso(x.dikumpulkan_pada),
    nilai: x.nilai ?? null,
  }));
}

/** nilai: angka 0-100 atau null (hapus nilai). */
export async function setNilai(idRaw, nilaiRaw) {
  const id = toId(idRaw);
  if (!id) return { error: "Data tidak ditemukan", status: 404 };

  let nilai = null;
  if (nilaiRaw !== null && nilaiRaw !== "" && nilaiRaw !== undefined) {
    nilai = Number(nilaiRaw);
    if (!Number.isFinite(nilai) || nilai < 0 || nilai > 100) {
      return { error: "Nilai harus berupa angka 0 sampai 100.", status: 400 };
    }
    nilai = Math.round(nilai * 10) / 10;
  }

  const sub = await queryOne("SELECT id FROM submission WHERE id = ? AND status = 'Sudah Dikumpulkan'", [id]);
  if (!sub) return { error: "Pengumpulan tidak ditemukan", status: 404 };

  await query("UPDATE submission SET nilai = ? WHERE id = ?", [nilai, id]);
  return { id: String(id), nilai };
}

/** Ringkasan khusus Admin: hanya data siswa & guru. */
export async function getAdminOverview() {
  const r = await queryOne(
    `SELECT
       (SELECT COUNT(*) FROM siswa WHERE status = 'Aktif') AS siswa_aktif,
       (SELECT COUNT(*) FROM siswa WHERE status <> 'Aktif') AS siswa_nonaktif,
       (SELECT COUNT(*) FROM staff WHERE role = 'guru') AS guru,
       (SELECT COUNT(DISTINCT kelas) FROM siswa) AS kelas`
  );
  const perKelas = await query(
    "SELECT kelas, COUNT(*) AS jumlah FROM siswa WHERE status = 'Aktif' GROUP BY kelas ORDER BY kelas ASC"
  );
  return {
    siswaAktif: Number(r.siswa_aktif),
    siswaNonaktif: Number(r.siswa_nonaktif),
    guru: Number(r.guru),
    kelas: Number(r.kelas),
    perKelas: perKelas.map((x) => ({ kelas: x.kelas, jumlah: Number(x.jumlah) })),
  };
}
