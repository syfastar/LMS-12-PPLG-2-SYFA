import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import prisma from "../lib/prisma";
import { hashPassword } from "../lib/password";

async function main() {
  const prompt = createInterface({ input: stdin, output: stdout });
  try {
    const existing = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });
    if (existing > 0) {
      throw new Error("Super Admin sudah tersedia. Bootstrap awal dibatalkan.");
    }

    const nama = (await prompt.question("Nama Super Admin: ")).trim();
    const email = (await prompt.question("Email Super Admin: ")).trim().toLowerCase();
    const password = await prompt.question("Password (min. 12 karakter): ");

    if (!nama || nama.length > 150) throw new Error("Nama wajib diisi (maksimal 150 karakter).");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) {
      throw new Error("Format email tidak valid.");
    }
    if (password.length < 12 || password.length > 200) {
      throw new Error("Password harus berisi 12 sampai 200 karakter.");
    }

    await prisma.user.create({
      data: {
        nama,
        email,
        password: hashPassword(password),
        role: "SUPER_ADMIN",
        passwordSementara: false,
      },
    });
    console.log("Akun Super Admin berhasil dibuat.");
  } finally {
    prompt.close();
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Bootstrap Super Admin gagal.");
  process.exitCode = 1;
});
