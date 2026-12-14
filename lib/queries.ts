import { query, queryOne, getPool } from "./db";

const iso = (d) => (d ? new Date(d).toISOString() : null);
const statusUjian = (tanggal) => (new Date(tanggal) <= new Date() ? "Tersedia" : "Mendatang");

function parseJson(value, fallback) {
  if (value == null) return fallback;
  if (typeof value !== "string") return value; // MySQL JSON -> sudah ter-parse
  try {
    return JSON.parse(value); // MariaDB menyimpan JSON sebagai teks
  } catch {
    return fallback;
  }
}

function toId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/* ---------- MATERI ---------- */
export async function getMateri(kelas) {
  const rows = await query(
    "SELECT id, judul, mata_pelajaran, kelas, ukuran_file, file_url, tanggal_upload FROM materi WHERE kelas = ? ORDER BY tanggal_upload DESC",
    [kelas]
  );
  return rows.map((m) => ({
    id: String(m.id),
    judul: m.judul,
    mataPelajaran: m.mata_pelajaran,
    kelas: m.kelas,
    ukuranFile: m.ukuran_file,
    fileUrl: m.file_url,
    tanggalUpload: iso(m.tanggal_upload),
  }));
}

/* ---------- TUGAS ---------- */
export async function getTugas(siswa) {
  const rows = await query(
    `SELECT t.id, t.judul, t.mata_pelajaran, t.deskripsi, t.deadline, s.status, s.nilai
     FROM tugas t
     LEFT JOIN submission s ON s.tugas_id = t.id AND s.siswa_id = ?
     WHERE t.kelas = ?
     ORDER BY t.deadline ASC`,
    [siswa.id, siswa.kelas]
  );
  return rows.map((t) => ({
    id: String(t.id),
    judul: t.judul,
    mataPelajaran: t.mata_pelajaran,
    deskripsi: t.deskripsi || "",
    deadline: iso(t.deadline),
    status: t.status || "Belum Dikumpulkan",
    nilai: t.nilai ?? null,
  }));
}

export async function kumpulkanTugas(siswa, tugasIdRaw, isiJawaban, berkasIdRaw) {
  const tugasId = toId(tugasIdRaw);
  if (!tugasId) return { error: "Tugas tidak ditemukan", status: 404 };

  const tugas = await queryOne("SELECT id FROM tugas WHERE id = ? AND kelas = ?", [tugasId, siswa.kelas]);
  if (!tugas) return { error: "Tugas tidak ditemukan", status: 404 };

  const teks = String(isiJawaban || "").trim().slice(0, 20000);
  let berkasId = null;
  if (berkasIdRaw != null && berkasIdRaw !== "") {
    berkasId = toId(berkasIdRaw);
    // lampiran harus file yang diunggah siswa ini sendiri
    const b = berkasId
      ? await queryOne("SELECT id FROM berkas WHERE id = ? AND uploader_role = 'siswa' AND uploader_id = ?", [berkasId, siswa.id])
      : null;
    if (!b) return { error: "Lampiran tidak valid", status: 400 };
  }
  if (!teks && !berkasId) {
    return { error: "Tulis jawaban, tempel link, atau lampirkan file dulu.", status: 400 };
  }

  const existing = await queryOne("SELECT status FROM submission WHERE tugas_id = ? AND siswa_id = ?", [tugasId, siswa.id]);
  if (existing?.status === "Sudah Dikumpulkan") {
    return { error: "Tugas ini sudah dikumpulkan", status: 409 };
  }

  await query(
    `INSERT INTO submission (tugas_id, siswa_id, status, isi_jawaban, berkas_id, dikumpulkan_pada)
     VALUES (?, ?, 'Sudah Dikumpulkan', ?, ?, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE status = 'Sudah Dikumpulkan', isi_jawaban = VALUES(isi_jawaban), berkas_id = VALUES(berkas_id), dikumpulkan_pada = UTC_TIMESTAMP()`,
    [tugasId, siswa.id, teks, berkasId]
  );
  const sub = await queryOne(
    "SELECT id, status, dikumpulkan_pada FROM submission WHERE tugas_id = ? AND siswa_id = ?",
    [tugasId, siswa.id]
  );
  return { id: String(sub.id), status: sub.status, dikumpulkanPada: iso(sub.dikumpulkan_pada) };
}

/* ---------- UJIAN ---------- */
export async function getUjian(siswa) {
  const rows = await query(
    `SELECT u.id, u.judul, u.mata_pelajaran, u.tanggal, u.durasi_menit, u.jumlah_soal,
            h.skor, h.jumlah_benar, h.jumlah_soal AS hasil_jumlah_soal
     FROM ujian u
     LEFT JOIN hasil_ujian h ON h.ujian_id = u.id AND h.siswa_id = ?
     WHERE u.kelas = ?
     ORDER BY u.tanggal ASC`,
    [siswa.id, siswa.kelas]
  );
  return rows.map((u) => ({
    id: String(u.id),
    judul: u.judul,
    mataPelajaran: u.mata_pelajaran,
    tanggal: iso(u.tanggal),
    durasiMenit: u.durasi_menit,
    jumlahSoal: u.jumlah_soal,
    status: statusUjian(u.tanggal),
    hasil:
      u.skor == null
        ? null
        : { skor: u.skor, jumlahBenar: u.jumlah_benar, jumlahSoal: u.hasil_jumlah_soal },
  }));
}

/**
 * Detail ujian untuk halaman pengerjaan. `jawaban_benar` TIDAK PERNAH ikut
 * dikirim ke browser.
 */
export async function getUjianDetail(siswa, ujianIdRaw) {
  const ujianId = toId(ujianIdRaw);
  if (!ujianId) return null;

  const ujian = await queryOne("SELECT * FROM ujian WHERE id = ? AND kelas = ?", [ujianId, siswa.kelas]);
  if (!ujian) return null;

  const status = statusUjian(ujian.tanggal);
  const info = {
    id: String(ujian.id),
    judul: ujian.judul,
    mataPelajaran: ujian.mata_pelajaran,
    durasiMenit: ujian.durasi_menit,
  };

  const hasil = await queryOne(
    "SELECT skor, jumlah_benar, jumlah_soal FROM hasil_ujian WHERE ujian_id = ? AND siswa_id = ?",
    [ujian.id, siswa.id]
  );
  if (hasil) {
    return {
      ujian: info,
      status,
      sudahDikerjakan: true,
      hasil: { skor: hasil.skor, jumlahBenar: hasil.jumlah_benar, jumlahSoal: hasil.jumlah_soal },
      soal: [],
    };
  }
  if (status !== "Tersedia") {
    return { ujian: info, status, sudahDikerjakan: false, hasil: null, soal: [] };
  }

  const soalRows = await query(
    "SELECT id, pertanyaan, pilihan FROM soal WHERE ujian_id = ? ORDER BY urutan ASC, id ASC",
    [ujian.id]
  );
  return {
    ujian: info,
    status,
    sudahDikerjakan: false,
    hasil: null,
    soal: soalRows.map((s) => ({
      id: String(s.id),
      pertanyaan: s.pertanyaan,
      pilihan: parseJson(s.pilihan, []),
    })),
  };
}

export async function kumpulkanUjian(siswa, ujianIdRaw, jawabanSiswa) {
  const ujianId = toId(ujianIdRaw);
  if (!ujianId) return { error: "Ujian tidak ditemukan", status: 404 };

  const ujian = await queryOne("SELECT id, tanggal FROM ujian WHERE id = ? AND kelas = ?", [ujianId, siswa.kelas]);
  if (!ujian) return { error: "Ujian tidak ditemukan", status: 404 };
  if (statusUjian(ujian.tanggal) !== "Tersedia") {
    return { error: "Ujian ini belum tersedia", status: 403 };
  }

  const existing = await queryOne("SELECT id FROM hasil_ujian WHERE ujian_id = ? AND siswa_id = ?", [ujian.id, siswa.id]);
  if (existing) return { error: "Ujian ini sudah pernah dikerjakan", status: 409 };

  // Penilaian dihitung di server memakai jawaban_benar dari database.
  const soalRows = await query("SELECT id, jawaban_benar FROM soal WHERE ujian_id = ? ORDER BY urutan ASC, id ASC", [ujian.id]);

  let jumlahBenar = 0;
  const jawaban = soalRows.map((s) => {
    const raw = jawabanSiswa?.[String(s.id)];
    const pilihanDipilih = Number.isInteger(raw) ? raw : null;
    if (pilihanDipilih === s.jawaban_benar) jumlahBenar += 1;
    return { soalId: s.id, pilihanDipilih };
  });

  const jumlahSoal = soalRows.length;
  const skor = jumlahSoal ? Math.round((jumlahBenar / jumlahSoal) * 100) : 0;

  try {
    await query(
      `INSERT INTO hasil_ujian (ujian_id, siswa_id, jawaban, skor, jumlah_benar, jumlah_soal, selesai_pada)
       VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [ujian.id, siswa.id, JSON.stringify(jawaban), skor, jumlahBenar, jumlahSoal]
    );
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return { error: "Ujian ini sudah pernah dikerjakan", status: 409 };
    }
    throw err;
  }
  return { skor, jumlahBenar, jumlahSoal };
}

/* ---------- DASHBOARD ---------- */
export async function getDashboard(siswa) {
  const [materiRow, tugasList, ujianList] = await Promise.all([
    queryOne("SELECT COUNT(*) AS total FROM materi WHERE kelas = ?", [siswa.kelas]),
    getTugas(siswa),
    getUjian(siswa),
  ]);

  const tugasTerbaru = tugasList.slice(0, 5).map((t) => ({
    id: t.id,
    judul: t.judul,
    deadline: t.deadline,
    status: t.status,
    nilai: t.nilai,
  }));
  const tugasAktif = tugasTerbaru.filter((t) => t.status !== "Sudah Dikumpulkan").length;

  const nilaiList = tugasList.map((t) => t.nilai).filter((n) => typeof n === "number");
  const rataRataNilai = nilaiList.length
    ? Math.round((nilaiList.reduce((a, b) => a + b, 0) / nilaiList.length) * 10) / 10
    : null;

  const ujian = ujianList.slice(0, 5).map((u) => ({
    id: u.id,
    judul: u.judul,
    tanggal: u.tanggal,
    status: u.status,
  }));

  return {
    materiTersedia: Number(materiRow?.total || 0),
    tugasAktif,
    ujianTersedia: ujian.filter((u) => u.status === "Tersedia").length,
    rataRataNilai,
    tugasTerbaru,
    ujian,
  };
}

export { getPool };
