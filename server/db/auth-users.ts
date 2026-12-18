import { hashPassword, verifyPassword } from "@/lib/auth-users/password";
import {
  isCreatableRole,
  isUserRole,
  type UserRole,
} from "@/lib/auth-users/roles";
import type { PrismaClient } from "../../generated/prisma/client";
import { DatabaseNotConfigured, getPrisma } from "./client";

export type AuthStoreErrorCode =
  | "storage_not_configured"
  | "user_not_found"
  | "user_already_exists"
  | "username_empty"
  | "password_empty"
  | "role_not_creatable"
  | "role_not_editable"
  | "invalid_role";

export class AuthStoreError extends Error {
  constructor(readonly code: AuthStoreErrorCode) {
    super(code);
    this.name = "AuthStoreError";
  }
}

export type AuthUser = {
  username: string;
  passwordHash: string;
  role: UserRole;
  updatedAt: string;
};

export type PublicAuthUser = {
  username: string;
  role: UserRole;
  updatedAt: string;
};

export const SUPER_ADMIN_USERNAME = "marvin";
const SUPER_ADMIN_PASSWORD = "super_marvin";

const ready = new WeakMap<PrismaClient, Promise<void>>();

function parseUserRole(value: string): UserRole {
  if (isUserRole(value)) return value;
  throw new AuthStoreError("invalid_role");
}

function toUser(row: {
  username: string;
  passwordHash: string;
  role: string;
  updatedAt: string;
}): AuthUser {
  return {
    username: row.username,
    passwordHash: row.passwordHash,
    role: parseUserRole(row.role),
    updatedAt: row.updatedAt,
  };
}

export function listPublicUsers(users: AuthUser[]): PublicAuthUser[] {
  return users.map(({ username, role, updatedAt }) => ({
    username,
    role,
    updatedAt,
  }));
}

async function seedIfEmpty(prisma: PrismaClient) {
  const existing = await prisma.authUser.findFirst({
    select: { username: true },
  });
  if (existing) return;
  await prisma.authUser.create({
    data: {
      username: SUPER_ADMIN_USERNAME,
      passwordHash: await hashPassword(SUPER_ADMIN_PASSWORD),
      role: "super_admin",
      updatedAt: new Date().toISOString(),
    },
  });
}

async function database() {
  let prisma: PrismaClient;
  try {
    prisma = getPrisma();
  } catch (error) {
    if (error instanceof DatabaseNotConfigured) {
      throw new AuthStoreError("storage_not_configured");
    }
    throw error;
  }
  let pending = ready.get(prisma);
  if (!pending) {
    pending = seedIfEmpty(prisma).catch((error) => {
      ready.delete(prisma);
      throw error;
    });
    ready.set(prisma, pending);
  }
  await pending;
  return prisma;
}

export async function loadAuthUsers() {
  const prisma = await database();
  const rows = await prisma.authUser.findMany({ orderBy: { username: "asc" } });
  return rows.map(toUser);
}

export async function getUserRole(username: string): Promise<UserRole | null> {
  const prisma = await database();
  const row = await prisma.authUser.findUnique({
    where: { username },
    select: { role: true },
  });
  return row && isUserRole(row.role) ? row.role : null;
}

export async function verifyCredentials(username: string, password: string) {
  if (!username || !password) return false;

  try {
    const prisma = await database();
    const row = await prisma.authUser.findUnique({
      where: { username },
      select: { passwordHash: true },
    });
    if (!row) return false;
    return verifyPassword(password, row.passwordHash);
  } catch {
    return false;
  }
}

export async function createUser(
  username: string,
  password: string,
  role: UserRole,
) {
  const name = username.trim();
  if (!name) throw new AuthStoreError("username_empty");
  if (!password) throw new AuthStoreError("password_empty");
  if (!isCreatableRole(role)) throw new AuthStoreError("role_not_creatable");

  const prisma = await database();
  const existing = await prisma.authUser.findUnique({
    where: { username: name },
    select: { username: true },
  });
  if (existing) throw new AuthStoreError("user_already_exists");

  const updatedAt = new Date().toISOString();
  await prisma.authUser.create({
    data: {
      username: name,
      passwordHash: await hashPassword(password),
      role,
      updatedAt,
    },
  });

  return {
    username: name,
    role,
    updatedAt,
  } satisfies PublicAuthUser;
}

export async function updateUserPassword(username: string, password: string) {
  if (!password) throw new AuthStoreError("password_empty");

  const prisma = await database();
  const existing = await prisma.authUser.findUnique({
    where: { username },
    select: { role: true },
  });
  if (!existing) throw new AuthStoreError("user_not_found");

  const updatedAt = new Date().toISOString();
  await prisma.authUser.update({
    where: { username },
    data: {
      passwordHash: await hashPassword(password),
      updatedAt,
    },
  });

  return {
    username,
    role: parseUserRole(existing.role),
    updatedAt,
  } satisfies PublicAuthUser;
}

export async function updateUserRole(username: string, role: UserRole) {
  if (!isCreatableRole(role)) throw new AuthStoreError("role_not_creatable");

  const prisma = await database();
  const existing = await prisma.authUser.findUnique({
    where: { username },
    select: { role: true },
  });
  if (!existing) throw new AuthStoreError("user_not_found");

  const currentRole = parseUserRole(existing.role);
  if (currentRole === "super_admin") {
    throw new AuthStoreError("role_not_editable");
  }

  const updatedAt = new Date().toISOString();
  await prisma.authUser.update({
    where: { username },
    data: { role, updatedAt },
  });

  return {
    username,
    role,
    updatedAt,
  } satisfies PublicAuthUser;
}
