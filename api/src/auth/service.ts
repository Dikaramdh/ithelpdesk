import bcrypt from "bcryptjs";
import { Prisma, UserStatus } from "@prisma/client";
import { prisma } from "../db/prisma";
import { createRefreshToken, hashRefreshToken, refreshTokenExpiry, signAccessToken } from "./security";
import type { AuthenticatedUser } from "./types";

export const authUserInclude = {
  role: { select: { code: true, name: true } },
  department: { select: { code: true, name: true } },
} satisfies Prisma.UserInclude;

type UserWithAuth = Prisma.UserGetPayload<{ include: typeof authUserInclude }>;

const dummyPasswordHash = "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export function toAuthenticatedUser(user: UserWithAuth): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    employeeNumber: user.employeeNumber,
    status: user.status,
    role: user.role,
    department: user.department,
  };
}

export async function authenticate(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email }, include: authUserInclude });
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? dummyPasswordHash);
  if (!user || !passwordMatches) throw new AuthError("Email atau password salah", 401, "INVALID_CREDENTIALS");
  if (user.status !== UserStatus.ACTIVE) throw new AuthError("Akun tidak aktif", 403, "ACCOUNT_INACTIVE");

  const refresh = createRefreshToken();
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role.code });
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    prisma.refreshToken.create({ data: { userId: user.id, tokenHash: refresh.tokenHash, expiresAt: refreshTokenExpiry() } }),
  ]);
  return { user: toAuthenticatedUser(user), accessToken, refreshToken: refresh.rawToken };
}

export async function rotateRefreshToken(rawToken: string) {
  const tokenHash = hashRefreshToken(rawToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { include: authUserInclude } },
  });
  if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
    throw new AuthError("Refresh token tidak valid atau sudah kedaluwarsa", 401, "INVALID_REFRESH_TOKEN");
  }
  if (stored.user.status !== UserStatus.ACTIVE) {
    throw new AuthError("Akun tidak aktif", 403, "ACCOUNT_INACTIVE");
  }

  const nextRefresh = createRefreshToken();
  const accessToken = signAccessToken({ sub: stored.user.id, email: stored.user.email, role: stored.user.role.code });
  await prisma.$transaction(async (transaction) => {
    const revoked = await transaction.refreshToken.updateMany({ where: { id: stored.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (revoked.count !== 1) throw new AuthError("Refresh token sudah digunakan", 401, "REFRESH_TOKEN_REUSED");
    await transaction.refreshToken.create({ data: { userId: stored.user.id, tokenHash: nextRefresh.tokenHash, expiresAt: refreshTokenExpiry() } });
  });
  return { user: toAuthenticatedUser(stored.user), accessToken, refreshToken: nextRefresh.rawToken };
}

export async function revokeRefreshToken(rawToken?: string) {
  if (!rawToken) return;
  await prisma.refreshToken.updateMany({ where: { tokenHash: hashRefreshToken(rawToken), revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function getActiveUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: authUserInclude });
  if (!user || user.status !== UserStatus.ACTIVE) throw new AuthError("Akun tidak aktif atau tidak ditemukan", 401, "ACCOUNT_INACTIVE");
  return toAuthenticatedUser(user);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.status !== UserStatus.ACTIVE) throw new AuthError("Akun tidak aktif atau tidak ditemukan", 401, "ACCOUNT_INACTIVE");
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new AuthError("Password saat ini salah", 400, "INVALID_CURRENT_PASSWORD");
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
}

export async function resetPassword(targetUserId: string, newPassword: string) {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: targetUserId }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({ where: { userId: targetUserId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
}

export class AuthError extends Error {
  constructor(public readonly message: string, public readonly statusCode: number, public readonly code: string) {
    super(message);
    this.name = "AuthError";
  }
}
