import { randomBytes } from "node:crypto";
import prisma from "../lib/prisma";
import { hashPassword } from "../lib/password";

const accounts = [
  { role: "ADMIN", username: "admin", nama: "Admin Lumina" },
  { role: "SUPER_ADMIN", username: "superadmin", nama: "Super Admin Lumina" },
  { role: "KEPSEK", username: "kepsek", nama: "Kepala Sekolah" },
  { role: "KURIKULUM", username: "kurikulum", nama: "Kurikulum" },
] as const;

const args = new Set(process.argv.slice(2));
const adminOnly = args.has("--admin-only");
const resetExisting = args.has("--reset");
const resetAll = args.has("--reset-all");

async function resetAllAccounts() {
  const plans = [];
  for (const account of accounts) {
    const existing = await prisma.user.findMany({
      where: { role: account.role },
      select: { id: true, status: true },
      take: 2,
    });
    if (existing.length > 1) {
      throw new Error(`Ditemukan lebih dari satu akun ${account.role}; tidak ada password yang diubah.`);
    }
    if (existing[0]?.status === "NONAKTIF") {
      throw new Error(`Akun ${account.role} berstatus nonaktif; tidak ada password yang diubah.`);
    }
    if (!existing.length) {
      const email = `${account.username}@lumina.local`;
      const emailOwner = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (emailOwner) {
        throw new Error(`Username ${account.username} sudah digunakan akun lain; tidak ada password yang diubah.`);
      }
    }
    plans.push({ account, existing: existing[0] || null, password: randomBytes(18).toString("base64url") });
  }

  await prisma.$transaction(async (tx) => {
    for (const plan of plans) {
      if (plan.existing) {
        await tx.user.update({
          where: { id: plan.existing.id },
          data: { password: hashPassword(plan.password), passwordSementara: true },
        });
      } else {
        await tx.user.create({
          data: {
            nama: plan.account.nama,
            email: `${plan.account.username}@lumina.local`,
            password: hashPassword(plan.password),
            role: plan.account.role,
            passwordSementara: true,
          },
        });
      }
    }
  });

  for (const plan of plans) {
    console.log(`${plan.account.role}: ${plan.existing ? "password direset" : "akun dibuat"}`);
    console.log(`  Username: ${plan.account.username}`);
    console.log(`  Password: ${plan.password}`);
    console.log("  Password baru bersifat sementara dan harus diganti setelah login.");
  }
}

async function main() {
  if (resetAll && (adminOnly || resetExisting)) {
    throw new Error("Gunakan --reset-all saja untuk membuat atau mereset semua akun privat.");
  }
  if (resetExisting && !adminOnly) {
    throw new Error("Reset dibatasi untuk akun Admin. Gunakan --admin-only --reset.");
  }

  try {
    if (resetAll) {
      await resetAllAccounts();
      return;
    }
    const selectedAccounts = adminOnly ? [accounts[0]] : accounts;
    for (const account of selectedAccounts) {
      const existingAccounts = await prisma.user.findMany({
        where: { role: account.role },
        select: { id: true, email: true },
        take: 2,
      });
      if (existingAccounts.length && !resetExisting) {
        console.log(`${account.role}: dilewati, akun dengan role ini sudah ada.`);
        continue;
      }
      if (resetExisting && existingAccounts.length > 1) {
        throw new Error("Ditemukan lebih dari satu akun Admin; reset dibatalkan agar akun yang salah tidak berubah.");
      }

      const password = randomBytes(18).toString("base64url");
      if (existingAccounts.length === 1 && resetExisting) {
        await prisma.user.update({
          where: { id: existingAccounts[0].id },
          data: { password: hashPassword(password), passwordSementara: true },
        });
        console.log(`${account.role}: password berhasil direset.`);
      } else {
        const email = `${account.username}@lumina.local`;
        const emailOwner = await prisma.user.findUnique({ where: { email }, select: { id: true } });
        if (emailOwner) {
          throw new Error(`Username ${account.username} sudah digunakan oleh akun lain.`);
        }
        await prisma.user.create({
          data: {
            nama: account.nama,
            email,
            password: hashPassword(password),
            role: account.role,
            passwordSementara: resetExisting,
          },
        });
        console.log(`${account.role} berhasil dibuat`);
      }
      console.log(`  Username: ${account.username}`);
      console.log(`  Password: ${password}`);
      if (resetExisting) console.log("  Password baru bersifat sementara dan harus diganti setelah login.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Pembuatan akun staf gagal.");
  process.exitCode = 1;
});
