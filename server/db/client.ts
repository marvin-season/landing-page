import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../../generated/prisma/client";

export class DatabaseNotConfigured extends Error {
  constructor() {
    super("storage_not_configured");
    this.name = "DatabaseNotConfigured";
  }
}

const globalForPrisma = globalThis as { prisma?: PrismaClient };

let injected: PrismaClient | undefined;

export function createPrismaClient(url: string, authToken?: string) {
  return new PrismaClient({
    adapter: new PrismaLibSql({
      url,
      ...(authToken ? { authToken } : {}),
    }),
  });
}

export function setPrisma(client: PrismaClient | undefined) {
  injected = client;
}

export function getPrisma() {
  if (injected) return injected;
  // This function constructs the client, so cache it on globalThis in every environment.
  if (globalForPrisma.prisma) return globalForPrisma.prisma;

  const url = process.env.TURSO_DATABASE_URL;
  if (!url) throw new DatabaseNotConfigured();

  const prisma = createPrismaClient(url, process.env.TURSO_DATABASE_AUTH_TOKEN);
  globalForPrisma.prisma = prisma;
  return prisma;
}
