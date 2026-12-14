import { randomBytes } from "node:crypto";
import prisma from "../lib/prisma";
import { hashPassword } from "../lib/password";

const accounts = [
  { role: "ADMIN", username: "admin", nama: "Admin Lumina" },
  { role: "SUPER_ADMIN", username: "superadmin", nama: "Super Admin Lumina" },
  { role: "KEPSEK", username: "kepsek", nama: "Kepala Sekolah" },
  { role: "KURIKULUM", username: "kurikulum", nama: "Kurikulum" },
] as const;

async function main() {
  try {
    for (const account of accounts) {
      const existing = await prisma.user.findFirst({
        where: { role: account.role },
        select: { id: true },
      });
      if (existing) {
        console.log(`${account.role}: dilewati, akun dengan role ini sudah ada.`);
        continue;
      }

      const email = `${account.username}@lumina.local`;
      const emailOwner = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (emailOwner) {
        throw new Error(`Username ${account.username} sudah digunakan oleh akun lain.`);
      }

      const password = randomBytes(18).toString("base64url");
      await prisma.user.create({
        data: {
          nama: account.nama,
          email,
          password: hashPassword(password),
          role: account.role,
          passwordSementara: false,
        },
      });

      console.log(`${account.role} berhasil dibuat`);
      console.log(`  Username: ${account.username}`);
      console.log(`  Password: ${password}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Pembuatan akun staf gagal.");
  process.exitCode = 1;
});
