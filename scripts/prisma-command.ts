import { spawnSync } from "node:child_process";
import path from "node:path";
import "../lib/prismaEnv";

const cli = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  env: process.env,
  stdio: "inherit",
});

if (result.error) {
  console.error("Prisma CLI gagal dijalankan.");
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
