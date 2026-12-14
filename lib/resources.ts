import { query, queryOne } from "./db";
import { hashPassword } from "./password";

/**
 * Konfigurasi CRUD untuk panel Admin/Guru. Nama kolom SQL hanya berasal dari
 * file ini (bukan dari input pengguna), jadi query yang dibangun aman.
 */
const FILE_URL_RE = /^(https?:\/\/\S+|\/api\/berkas\/\d+|#)$/;

export const RESOURCES = {
  siswa: {
    key: "siswa",
    table: "siswa",
    label: "Data Siswa",
    singular: "Siswa",
    icon: "🎓",
    roles: ["admin", "super_admin"],
    description: "Kelola akun siswa. Siswa masuk memakai NIS dan password.",
    orderBy: "t.nama ASC",
    fields: [
      { key: "nama", column: "nama", label: "Nama lengkap", type: "text", required: true, max: 150 },
      { key: "nis", column: "nis", label: "NIS (dipakai untuk login)", type: "text", required: true, max: 30 },
      { key: "kelas", column: "kelas", label: "Kelas", type: "text", required: true, max: 50, placeholder: "contoh: X PPLG 1" },
      { key: "jurusan", column: "jurusan", label: "Jurusan", type: "text", required: true, max: 150 },
      { key: "semester", column: "semester", label: "Semester", type: "text", required: true, max: 50, placeholder: "contoh: Ganjil 24/25" },
      { key: "status", column: "status", label: "Status", type: "select", required: true, options: ["Aktif", "Nonaktif"], default: "Aktif" },
      { key: "password", column: "password_hash", label: "Password", type: "password", required: true, help: "Minimal 6 karakter." },
    ],
    columns: [
      { key: "nama", label: "Nama" },
      { key: "nis", label: "NIS" },
      { key: "kelas", label: "Kelas" },
      { key: "jurusan", label: "Jurusan" },
      { key: "status", label: "Status" },
    ],
  },

  guru: {
    key: "guru",
    table: "staff",
    label: "Data Guru",
    singular: "Guru",
    icon: "👤",
    roles: ["admin", "super_admin"],
    description: "Kelola akun guru. Guru masuk memakai username dan password.",
    orderBy: "t.nama ASC",
    where: "t.role = 'guru'", // akun admin tidak ikut tampil / bisa diubah dari sini
    fixed: { role: "guru" }, // akun yang dibuat lewat menu ini selalu berperan guru
    fields: [
      { key: "nama", column: "nama", label: "Nama lengkap", type: "text", required: true, max: 150 },
      { key: "username", column: "username", label: "Username (untuk login)", type: "text", required: true, max: 50 },
      { key: "password", column: "password_hash", label: "Password", type: "password", required: true, help: "Minimal 6 karakter." },
    ],
    columns: [
      { key: "nama", label: "Nama" },
      { key: "username", label: "Username" },
    ],
  },

  materi: {
    key: "materi",
    table: "materi",
    label: "Materi Pelajaran",
    singular: "Materi",
    icon: "📘",
    roles: ["admin", "super_admin", "guru"],
    description: "Unggah file materi (maks. 4 MB) atau tempel link, untuk kelas tertentu.",
    orderBy: "t.tanggal_upload DESC",
    fields: [
      { key: "judul", column: "judul", label: "Judul materi", type: "text", required: true, max: 255 },
      { key: "mataPelajaran", column: "mata_pelajaran", label: "Mata pelajaran", type: "text", required: true, max: 150 },
      { key: "kelas", column: "kelas", label: "Kelas", type: "text", required: true, max: 50, placeholder: "contoh: X PPLG 1" },
      { key: "fileUrl", column: "file_url", label: "File / link materi", type: "file", required: true, sizeField: "ukuranFile", help: "Unggah file, atau tempel link (https://...)." },
      { key: "ukuranFile", column: "ukuran_file", label: "Ukuran file", type: "text", max: 30, default: "-", help: "Terisi otomatis saat unggah file." },
      { key: "tanggalUpload", column: "tanggal_upload", label: "Tanggal upload", type: "datetime", required: true, defaultNow: true },
    ],
    columns: [
      { key: "judul", label: "Judul" },
      { key: "mataPelajaran", label: "Mata pelajaran" },
      { key: "kelas", label: "Kelas" },
      { key: "ukuranFile", label: "Ukuran" },
      { key: "tanggalUpload", label: "Tanggal", type: "date" },
    ],
  },

  tugas: {
    key: "tugas",
    table: "tugas",
    label: "Tugas",
    singular: "Tugas",
    icon: "📋",
    roles: ["admin", "super_admin", "guru"],
    description: "Buat tugas untuk kelas. Nilai diberikan lewat menu Penilaian Tugas.",
    orderBy: "t.deadline DESC",
    fields: [
      { key: "judul", column: "judul", label: "Judul tugas", type: "text", required: true, max: 255 },
      { key: "mataPelajaran", column: "mata_pelajaran", label: "Mata pelajaran", type: "text", required: true, max: 150 },
      { key: "kelas", column: "kelas", label: "Kelas", type: "text", required: true, max: 50, placeholder: "contoh: X PPLG 1" },
      { key: "deadline", column: "deadline", label: "Deadline", type: "datetime", required: true },
      { key: "deskripsi", column: "deskripsi", label: "Petunjuk / deskripsi", type: "textarea", max: 5000 },
    ],
    columns: [
      { key: "judul", label: "Judul" },
      { key: "mataPelajaran", label: "Mata pelajaran" },
      { key: "kelas", label: "Kelas" },
      { key: "deadline", label: "Deadline", type: "date" },
    ],
  },

  ujian: {
    key: "ujian",
    table: "ujian",
    label: "Ujian & Kuis",
    singular: "Ujian",
    icon: "📝",
    roles: ["admin", "super_admin", "guru"],
    description: "Atur jadwal & durasi ujian. Isi soalnya di menu Bank Soal.",
    orderBy: "t.tanggal DESC",
    fields: [
      { key: "judul", column: "judul", label: "Judul ujian", type: "text", required: true, max: 255 },
      { key: "mataPelajaran", column: "mata_pelajaran", label: "Mata pelajaran", type: "text", required: true, max: 150 },
      { key: "kelas", column: "kelas", label: "Kelas", type: "text", required: true, max: 50, placeholder: "contoh: X PPLG 1" },
      { key: "tanggal", column: "tanggal", label: "Tersedia mulai", type: "datetime", required: true },
      { key: "durasiMenit", column: "durasi_menit", label: "Durasi (menit)", type: "number", required: true, min: 1, max: 600, default: 60 },
      { key: "jumlahSoal", column: "jumlah_soal", label: "Jumlah soal", type: "number", readOnly: true },
    ],
    columns: [
      { key: "judul", label: "Judul" },
      { key: "mataPelajaran", label: "Mata pelajaran" },
      { key: "kelas", label: "Kelas" },
      { key: "tanggal", label: "Mulai", type: "datetime" },
      { key: "durasiMenit", label: "Durasi (mnt)" },
      { key: "jumlahSoal", label: "Soal" },
    ],
  },

  soal: {
    key: "soal",
    table: "soal",
    label: "Bank Soal",
    singular: "Soal",
    icon: "❓",
    roles: ["admin", "super_admin", "guru"],
    description: "Soal pilihan ganda per ujian. Jawaban benar tidak pernah dikirim ke browser siswa.",
    orderBy: "u.tanggal DESC, t.ujian_id ASC, t.urutan ASC, t.id ASC",
    joins: "LEFT JOIN ujian u ON u.id = t.ujian_id",
    extra: ["u.judul AS ujianJudul"],
    filterBy: "ujianId",
    filterLabel: "Semua ujian",
    after: "syncJumlahSoal",
    fields: [
      { key: "ujianId", column: "ujian_id", label: "Ujian", type: "ref", required: true, ref: { table: "ujian", label: "judul", extra: "kelas" } },
      { key: "pertanyaan", column: "pertanyaan", label: "Pertanyaan", type: "textarea", required: true, max: 5000 },
      { key: "pilihan", column: "pilihan", label: "Pilihan jawaban", type: "list", required: true, help: "Satu pilihan per baris (minimal 2)." },
      { key: "jawabanBenar", column: "jawaban_benar", label: "Nomor jawaban benar", type: "number", required: true, min: 1, max: 20, offset: 1, help: "1 = pilihan pertama, 2 = kedua, dst." },
      { key: "urutan", column: "urutan", label: "Urutan soal", type: "number", min: 0, max: 9999, default: 1 },
    ],
    columns: [
      { key: "ujianJudul", label: "Ujian" },
      { key: "urutan", label: "No" },
      { key: "pertanyaan", label: "Pertanyaan" },
      { key: "pilihan", label: "Pilihan", type: "list" },
    ],
    validate: (data) => {
      const n = Array.isArray(data.pilihan) ? data.pilihan.length : 0;
      if (data.jawabanBenar > n) return `Nomor jawaban benar (${data.jawabanBenar}) melebihi jumlah pilihan (${n}).`;
      return null;
    },
  },

  hasil: {
    key: "hasil",
    table: "hasil_ujian",
    label: "Hasil Ujian",
    singular: "Hasil",
    icon: "📊",
    roles: ["admin", "super_admin", "guru", "kepsek", "kurikulum"],
    description: "Nilai ujian siswa. Reset hasil agar siswa bisa mengerjakan ulang.",
    orderBy: "t.selesai_pada DESC",
    joins: "LEFT JOIN siswa si ON si.id = t.siswa_id LEFT JOIN ujian u ON u.id = t.ujian_id",
    extra: ["si.nama AS siswaNama", "si.kelas AS siswaKelas", "u.judul AS ujianJudul"],
    readOnly: true,
    deleteLabel: "Reset",
    deleteConfirm: "Reset hasil ini? Siswa akan bisa mengerjakan ujian ulang.",
    fields: [
      { key: "skor", column: "skor", label: "Skor", type: "number", readOnly: true },
      { key: "jumlahBenar", column: "jumlah_benar", label: "Benar", type: "number", readOnly: true },
      { key: "jumlahSoal", column: "jumlah_soal", label: "Jumlah soal", type: "number", readOnly: true },
      { key: "selesaiPada", column: "selesai_pada", label: "Selesai", type: "datetime", readOnly: true },
    ],
    columns: [
      { key: "siswaNama", label: "Siswa" },
      { key: "siswaKelas", label: "Kelas" },
      { key: "ujianJudul", label: "Ujian" },
      { key: "skor", label: "Skor" },
      { key: "jumlahBenar", label: "Benar" },
      { key: "jumlahSoal", label: "Dari" },
      { key: "selesaiPada", label: "Selesai", type: "datetime" },
    ],
  },
};

const AFTER_HOOKS = {
  // jumlah_soal pada tabel ujian selalu mengikuti jumlah soal sebenarnya
  syncJumlahSoal: () =>
    query("UPDATE ujian SET jumlah_soal = (SELECT COUNT(*) FROM soal WHERE soal.ujian_id = ujian.id)"),
};

export function getResource(key) {
  return Object.prototype.hasOwnProperty.call(RESOURCES, key) ? RESOURCES[key] : null;
}

export function toId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/* ---------- membaca ---------- */
function parseJsonArray(v) {
  if (Array.isArray(v)) return v;
  if (typeof v !== "string") return [];
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function fromDb(field, v) {
  if (v == null) return field.type === "list" ? [] : null;
  switch (field.type) {
    case "datetime":
      return new Date(v).toISOString();
    case "list":
      return parseJsonArray(v);
    case "number":
      return Number(v) + (field.offset || 0);
    default:
      return v;
  }
}

function selectSql(res) {
  const cols = ["t.id AS `id`"];
  for (const f of res.fields) {
    if (f.type === "password") continue;
    cols.push(`t.\`${f.column}\` AS \`${f.key}\``);
  }
  for (const e of res.extra || []) cols.push(e);
  return `SELECT ${cols.join(", ")} FROM \`${res.table}\` t ${res.joins || ""}`;
}

function mapRow(res, row) {
  const out = { ...row, id: row.id };
  for (const f of res.fields) {
    if (f.type === "password") continue;
    out[f.key] = fromDb(f, row[f.key]);
  }
  return out;
}

export async function listRows(res) {
  const where = res.where ? `WHERE ${res.where}` : "";
  const rows = await query(`${selectSql(res)} ${where} ORDER BY ${res.orderBy}`);
  return rows.map((r) => mapRow(res, r));
}

export async function getRow(res, id) {
  const where = res.where ? ` AND (${res.where})` : "";
  const row = await queryOne(`${selectSql(res)} WHERE t.id = ?${where} LIMIT 1`, [id]);
  return row ? mapRow(res, row) : null;
}

export async function loadRefOptions(res) {
  const out = {};
  for (const f of res.fields) {
    if (f.type !== "ref") continue;
    const cols = [f.ref.label, f.ref.extra].filter(Boolean).map((c) => `\`${c}\``).join(", ");
    const rows = await query(`SELECT id, ${cols} FROM \`${f.ref.table}\` ORDER BY id DESC`);
    out[f.key] = rows.map((r) => ({
      value: r.id,
      label: f.ref.extra ? `${r[f.ref.label]} · ${r[f.ref.extra]}` : String(r[f.ref.label]),
    }));
  }
  return out;
}

export function serializeResource(res) {
  const typeOf = (key) => res.fields.find((f) => f.key === key)?.type || "text";
  return {
    key: res.key,
    label: res.label,
    singular: res.singular,
    icon: res.icon,
    description: res.description,
    readOnly: !!res.readOnly,
    deleteLabel: res.deleteLabel || "Hapus",
    deleteConfirm: res.deleteConfirm || null,
    filterBy: res.filterBy || null,
    filterLabel: res.filterLabel || null,
    fields: res.fields
      .filter((f) => !f.readOnly)
      .map((f) => ({
        key: f.key,
        label: f.label,
        type: f.type,
        required: !!f.required,
        options: f.options || null,
        help: f.help || null,
        placeholder: f.placeholder || null,
        sizeField: f.sizeField || null,
        default: f.default ?? null,
        defaultNow: !!f.defaultNow,
        min: f.min ?? null,
        max: f.max ?? null,
      })),
    columns: res.columns.map((c) => ({ key: c.key, label: c.label, type: c.type || typeOf(c.key) })),
  };
}

/* ---------- validasi input ---------- */
export async function parseInput(res, body, isCreate) {
  const values = {}; // kolom db -> nilai
  const data = {}; // key api -> nilai terparse (untuk validate)
  const src = body && typeof body === "object" ? body : {};

  for (const f of res.fields) {
    if (f.readOnly) continue;
    let v = src[f.key];
    const label = f.label;
    const empty = v == null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);

    if (f.type === "password") {
      if (empty) {
        if (isCreate && f.required) return { error: `${label} wajib diisi.` };
        continue; // kosong saat edit = tidak diubah
      }
      if (String(v).length < 6) return { error: "Password minimal 6 karakter." };
      if (String(v).length > 100) return { error: "Password terlalu panjang." };
      values[f.column] = hashPassword(String(v));
      continue;
    }

    if (empty) {
      if (f.default != null && f.type !== "number" && f.type !== "select") {
        v = f.default;
      } else if (f.type === "number" && f.default != null && !f.required) {
        v = f.default;
      } else if (f.required) {
        return { error: `${label} wajib diisi.` };
      } else {
        values[f.column] = null;
        data[f.key] = null;
        continue;
      }
    }

    switch (f.type) {
      case "text":
      case "textarea": {
        const s = String(v).trim();
        if (s.length > (f.max || 255)) return { error: `${label} maksimal ${f.max || 255} karakter.` };
        values[f.column] = s;
        data[f.key] = s;
        break;
      }
      case "select": {
        const s = String(v);
        if (!f.options.includes(s)) return { error: `${label} tidak valid.` };
        values[f.column] = s;
        data[f.key] = s;
        break;
      }
      case "number": {
        const n = Number(v);
        if (!Number.isInteger(n)) return { error: `${label} harus berupa bilangan bulat.` };
        if (f.min != null && n < f.min) return { error: `${label} minimal ${f.min}.` };
        if (f.max != null && n > f.max) return { error: `${label} maksimal ${f.max}.` };
        values[f.column] = n - (f.offset || 0);
        data[f.key] = n;
        break;
      }
      case "datetime": {
        const d = new Date(v);
        if (Number.isNaN(d.getTime())) return { error: `${label} tidak valid.` };
        values[f.column] = d;
        data[f.key] = d;
        break;
      }
      case "ref": {
        const id = toId(v);
        if (!id) return { error: `${label} tidak valid.` };
        const exists = await queryOne(`SELECT id FROM \`${f.ref.table}\` WHERE id = ? LIMIT 1`, [id]);
        if (!exists) return { error: `${label} tidak ditemukan.` };
        values[f.column] = id;
        data[f.key] = id;
        break;
      }
      case "list": {
        const arr = (Array.isArray(v) ? v : String(v).split("\n")).map((x) => String(x).trim()).filter(Boolean);
        if (arr.length < 2) return { error: `${label}: isi minimal 2 pilihan.` };
        if (arr.length > 20) return { error: `${label}: maksimal 20 pilihan.` };
        if (arr.some((x) => x.length > 500)) return { error: `${label}: tiap pilihan maksimal 500 karakter.` };
        values[f.column] = JSON.stringify(arr);
        data[f.key] = arr;
        break;
      }
      case "file": {
        const s = String(v).trim();
        if (s.length > 500) return { error: `${label} terlalu panjang.` };
        if (!FILE_URL_RE.test(s)) return { error: `${label}: gunakan link https://... atau unggah file.` };
        values[f.column] = s;
        data[f.key] = s;
        break;
      }
      default:
        return { error: `Tipe field tidak dikenal: ${f.type}` };
    }
  }

  if (res.validate) {
    const msg = res.validate(data);
    if (msg) return { error: msg };
  }
  return { values };
}

/* ---------- menulis ---------- */
async function runAfter(res) {
  if (res.after) await AFTER_HOOKS[res.after]();
}

export async function createRow(res, input) {
  const values = { ...input, ...(res.fixed || {}) };
  const cols = Object.keys(values);
  const sql = `INSERT INTO \`${res.table}\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`;
  const result = await query(sql, cols.map((c) => values[c]));
  await runAfter(res);
  return result.insertId;
}

export async function updateRow(res, id, values) {
  const cols = Object.keys(values);
  if (cols.length) {
    const sql = `UPDATE \`${res.table}\` SET ${cols.map((c) => `\`${c}\` = ?`).join(", ")} WHERE id = ?`;
    await query(sql, [...cols.map((c) => values[c]), id]);
  }
  await runAfter(res);
}

export async function deleteRow(res, id) {
  await query(`DELETE FROM \`${res.table}\` WHERE id = ?`, [id]);
  await runAfter(res);
}
