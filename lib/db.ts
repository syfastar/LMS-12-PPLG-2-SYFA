import mysql from "mysql2/promise";
import "./prismaEnv";

/**
 * Koneksi MySQL (pool) yang di-cache di globalThis supaya:
 * - saat `next dev` tidak membuat pool baru tiap hot-reload
 * - di Vercel (serverless) satu instance function memakai ulang pool-nya
 *
 * Konfigurasi lewat environment variable (lihat .env.example):
 *   DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL
 */
export function getDbConfig() {
  const databaseUrl = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
  const host = process.env.DB_HOST || databaseUrl?.hostname || "127.0.0.1";
  const usesTiDBCloud = host.endsWith(".tidbcloud.com");
  return {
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
}

function createPool() {
  return mysql.createPool({
    ...getDbConfig(),
    waitForConnections: true,
    connectionLimit: 5,
    maxIdle: 5,
    idleTimeout: 60000,
    connectTimeout: 15000,
    enableKeepAlive: true,
    timezone: "Z", // simpan & baca tanggal sebagai UTC
    charset: "utf8mb4",
  });
}

export function getPool() {
  if (!globalThis._lmsMysqlPool) {
    globalThis._lmsMysqlPool = createPool();
  }
  return globalThis._lmsMysqlPool;
}

export async function query(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

export function isMissingTableError(error: unknown, tableName: string) {
  if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ER_NO_SUCH_TABLE") {
    return false;
  }
  return "sqlMessage" in error
    && typeof error.sqlMessage === "string"
    && error.sqlMessage.includes(`.${tableName}' doesn't exist`);
}
