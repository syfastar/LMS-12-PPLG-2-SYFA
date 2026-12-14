import "./prismaEnv";
import { PrismaClient } from "@prisma/client";

declare global {
  var luminaPrisma: PrismaClient | undefined;
}

const prisma = globalThis.luminaPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.luminaPrisma = prisma;
}

export default prisma;
