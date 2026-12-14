import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

if (process.env.DATABASE_URL) {
  const databaseUrl = new URL(process.env.DATABASE_URL);
  const usesTiDBCloud = databaseUrl.hostname.endsWith(".tidbcloud.com");
  if (process.env.DB_SSL === "true" || usesTiDBCloud) {
    databaseUrl.searchParams.set(
      "sslaccept",
      process.env.DB_SSL_STRICT === "false" ? "accept_invalid_certs" : "strict",
    );
    process.env.DATABASE_URL = databaseUrl.toString();
  }
} else {
  const host = process.env.DB_HOST || "127.0.0.1";
  const port = process.env.DB_PORT || "3306";
  const user = encodeURIComponent(process.env.DB_USER || "root");
  const password = encodeURIComponent(process.env.DB_PASSWORD || "");
  const database = encodeURIComponent(process.env.DB_NAME || "lumina");
  const ssl = process.env.DB_SSL === "true" || host.endsWith(".tidbcloud.com")
    ? `?sslaccept=${process.env.DB_SSL_STRICT === "false" ? "accept_invalid_certs" : "strict"}`
    : "";
  process.env.DATABASE_URL = `mysql://${user}:${password}@${host}:${port}/${database}${ssl}`;
}
