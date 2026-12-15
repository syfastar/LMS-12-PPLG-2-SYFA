/**
 * npm run db:setup  -> buat tabel yang belum ada; isi data contoh HANYA bila database masih kosong
 * npm run db:reset  -> HAPUS semua tabel, buat ulang, isi data contoh (data lama hilang!)
 *
 * Membaca koneksi dari .env.local (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL).
 * Bisa juga dipakai untuk mengisi database cloud (Aiven, TiDB, Railway, dll.)
 * asalkan .env.local diarahkan ke database tersebut.
 */
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: ".env.local" });
require("dotenv").config({ path: ".env" });
const mysql = require("mysql2/promise");

const databaseUrl = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
const host = process.env.DB_HOST || databaseUrl?.hostname || "127.0.0.1";
const usesTiDBCloud = host.endsWith(".tidbcloud.com");
const cfg = {
  host,
  port: Number(process.env.DB_PORT || databaseUrl?.port || 3306),
  user: process.env.DB_USER || (databaseUrl ? decodeURIComponent(databaseUrl.username) : "root"),
  password: process.env.DB_PASSWORD || (databaseUrl ? decodeURIComponent(databaseUrl.password) : ""),
  database: process.env.DB_NAME || databaseUrl?.pathname.slice(1) || "lumina",
  ssl:
    process.env.DB_SSL === "true" || usesTiDBCloud
      ? { minVersion: "TLSv1.2", rejectUnauthorized: process.env.DB_SSL_STRICT !== "false" }
      : undefined,
};

async function main() {
  const reset = process.argv.includes("--reset");

  // 1) Coba buat database kalau belum ada (di hosting cloud biasanya sudah ada / tidak diizinkan -> dilewati)
  try {
    const admin = await mysql.createConnection({ ...cfg, database: undefined });
    await admin.query(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await admin.end();
  } catch (err) {
    console.log("(Lewati pembuatan database:", err.code || err.message, ")");
  }

  // 2) Jalankan schema + seed
  const conn = await mysql.createConnection({ ...cfg, multipleStatements: true });
  console.log(`Terhubung ke ${cfg.host}:${cfg.port}/${cfg.database}`);

  const TABLES = ["hasil_ujian", "soal", "submission", "ujian", "tugas", "materi", "berkas", "staff", "siswa"];

  if (reset) {
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const t of TABLES) await conn.query(`DROP TABLE IF EXISTS \`${t}\``);
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    console.log("Semua tabel lama dihapus.");
  } else {
    // Deteksi skema versi lama (sebelum ada login) yang tidak bisa di-upgrade otomatis
    const [old] = await conn.query(
      "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = ? AND table_name = 'siswa'",
      [cfg.database]
    );
    if (old[0].n > 0) {
      const [col] = await conn.query(
        "SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema = ? AND table_name = 'siswa' AND column_name = 'password_hash'",
        [cfg.database]
      );
      if (col[0].n === 0) {
        console.error("Skema lama terdeteksi (belum ada kolom password). Jalankan: npm run db:reset");
        process.exit(1);
      }
    }

    const [staffTable] = await conn.query(
      "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = ? AND table_name = 'staff'",
      [cfg.database]
    );
    if (staffTable[0].n > 0) {
      const [oldNip] = await conn.query(
        "SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema = ? AND table_name = 'staff' AND column_name = 'nip'",
        [cfg.database]
      );
      const [oldUsername] = await conn.query(
        "SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema = ? AND table_name = 'staff' AND column_name = 'username'",
        [cfg.database]
      );
      if (oldNip[0].n === 0 && oldUsername[0].n > 0) {
        await conn.query("ALTER TABLE staff CHANGE COLUMN username nip VARCHAR(50) NOT NULL");
        const [legacyIndex] = await conn.query(
          "SELECT COUNT(*) AS n FROM information_schema.statistics WHERE table_schema = ? AND table_name = 'staff' AND index_name = 'uq_staff_username'",
          [cfg.database]
        );
        if (legacyIndex[0].n > 0) {
          await conn.query("ALTER TABLE staff DROP INDEX uq_staff_username");
        }
        const [nipIndex] = await conn.query(
          "SELECT COUNT(*) AS n FROM information_schema.statistics WHERE table_schema = ? AND table_name = 'staff' AND column_name = 'nip' AND non_unique = 0",
          [cfg.database]
        );
        if (nipIndex[0].n === 0) {
          await conn.query("ALTER TABLE staff ADD UNIQUE KEY uq_staff_nip (nip)");
        }
        console.log("Kolom login staff dimigrasikan dari username ke NIP.");
      }
    }
  }

  await conn.query(fs.readFileSync(path.join(__dirname, "../database/schema.sql"), "utf8"));
  console.log("Tabel siap.");

  const [cnt] = await conn.query("SELECT COUNT(*) AS n FROM staff");
  if (reset || cnt[0].n === 0) {
    await conn.query(fs.readFileSync(path.join(__dirname, "../database/seed.sql"), "utf8"));
    console.log("Data contoh + akun demo dimasukkan.");
    console.log("  Siswa: NIS 2024001 / siswa123");
    console.log("  Admin: admin / admin123 | Guru NIP: 198001001 / guru123");
  } else {
    console.log("Database sudah berisi data, seed dilewati (pakai npm run db:reset untuk mengulang dari nol).");
  }
  await conn.end();
}

main().catch((err) => {
  console.error("Gagal:", err.message);
  process.exit(1);
});
