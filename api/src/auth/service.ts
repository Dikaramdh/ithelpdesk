import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma, UserStatus } from "@prisma/client";
import { prisma } from "../db/prisma";
import { presentStoreUser, recordAudit, store, useInMemoryStore } from "../db/store";
import { createRefreshToken, hashRefreshToken, refreshTokenExpiry, signAccessToken } from "./security";
import type { AuthenticatedUser, NotificationPreferences } from "./types";

export const authUserInclude = {
  role: { select: { code: true, name: true } },
  department: { select: { code: true, name: true } },
} satisfies Prisma.UserInclude;

type UserWithAuth = Prisma.UserGetPayload<{ include: typeof authUserInclude }>;

const dummyPasswordHash = "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

function normalizePreferences(raw: unknown): NotificationPreferences {
  if (typeof raw === "object" && raw !== null) {
    const obj = raw as Record<string, unknown>;
    return {
      ticket: typeof obj.ticket === "boolean" ? obj.ticket : true,
      comment: typeof obj.comment === "boolean" ? obj.comment : true,
      finished: typeof obj.finished === "boolean" ? obj.finished : true,
    };
  }
  return { ticket: true, comment: true, finished: true };
}

export function toAuthenticatedUser(user: UserWithAuth): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    employeeNumber: user.employeeNumber,
    phone: user.phone,
    status: user.status,
    role: user.role,
    department: user.department,
    notificationPreferences: normalizePreferences(user.notificationPreferences),
  };
}

export async function authenticate(email: string, password: string, ipAddress?: string) {
  if (useInMemoryStore()) {
    const user = store.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? dummyPasswordHash);
    if (!user || !passwordMatches) {
      recordAudit(user?.id ?? null, "AUTH_LOGIN_FAILED", "User", user?.id ?? null, null, ipAddress ?? "127.0.0.1");
      throw new AuthError("Email atau password salah", 401, "INVALID_CREDENTIALS");
    }
    if (user.status !== "ACTIVE") {
      throw new AuthError("Akun tidak aktif", 403, "ACCOUNT_INACTIVE");
    }
    if (store.maintenanceMode && user.roleCode !== "SUPERADMIN") {
      throw new AuthError("Sistem sedang dalam mode pemeliharaan oleh Superadmin", 503, "MAINTENANCE_MODE");
    }
    const refresh = createRefreshToken();
    const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.roleCode });
    user.lastLoginAt = new Date().toISOString();
    store.refreshTokens.push({
      id: crypto.randomUUID(),
      userId: user.id,
      tokenHash: refresh.tokenHash,
      expiresAt: refreshTokenExpiry(),
      revokedAt: null,
    });
    recordAudit(user.id, "AUTH_LOGIN", "User", user.id, null, ipAddress ?? "127.0.0.1");
    return { user: presentStoreUser(user) as AuthenticatedUser, accessToken, refreshToken: refresh.rawToken };
  }

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() }, include: authUserInclude });
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? dummyPasswordHash);
  if (!user || !passwordMatches) {
    await prisma.auditLog
      .create({
        data: {
          actorId: user?.id ?? null,
          action: "AUTH_LOGIN_FAILED",
          entity: "User",
          entityId: user?.id ?? null,
          ipAddress: ipAddress ?? "127.0.0.1",
        },
      })
      .catch(() => undefined);
    throw new AuthError("Email atau password salah", 401, "INVALID_CREDENTIALS");
  }
  if (user.status !== UserStatus.ACTIVE) throw new AuthError("Akun tidak aktif", 403, "ACCOUNT_INACTIVE");

  const maintenanceSetting = await prisma.systemSetting.findUnique({ where: { key: "maintenance_mode" } }).catch(() => null);
  const maintenanceEnabled =
    typeof maintenanceSetting?.value === "boolean"
      ? maintenanceSetting.value
      : typeof maintenanceSetting?.value === "object" &&
          maintenanceSetting.value !== null &&
          (maintenanceSetting.value as { enabled?: unknown }).enabled === true;
  if (maintenanceEnabled && user.role.code !== "SUPERADMIN") {
    throw new AuthError("Sistem sedang dalam mode pemeliharaan oleh Superadmin", 503, "MAINTENANCE_MODE");
  }

  const refresh = createRefreshToken();
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role.code });
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    prisma.refreshToken.create({ data: { userId: user.id, tokenHash: refresh.tokenHash, expiresAt: refreshTokenExpiry() } }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "AUTH_LOGIN",
        entity: "User",
        entityId: user.id,
        ipAddress: ipAddress ?? "127.0.0.1",
      },
    }),
  ]);
  return { user: toAuthenticatedUser(user), accessToken, refreshToken: refresh.rawToken };
}

export async function rotateRefreshToken(rawToken: string) {
  const tokenHash = hashRefreshToken(rawToken);
  if (useInMemoryStore()) {
    const stored = store.refreshTokens.find((t) => t.tokenHash === tokenHash);
    if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
      throw new AuthError("Refresh token tidak valid atau sudah kedaluwarsa", 401, "INVALID_REFRESH_TOKEN");
    }
    const user = store.users.find((u) => u.id === stored.userId);
    if (!user || user.status !== "ACTIVE") {
      throw new AuthError("Akun tidak aktif", 403, "ACCOUNT_INACTIVE");
    }
    stored.revokedAt = new Date();
    const nextRefresh = createRefreshToken();
    const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.roleCode });
    store.refreshTokens.push({
      id: crypto.randomUUID(),
      userId: user.id,
      tokenHash: nextRefresh.tokenHash,
      expiresAt: refreshTokenExpiry(),
      revokedAt: null,
    });
    return { user: presentStoreUser(user) as AuthenticatedUser, accessToken, refreshToken: nextRefresh.rawToken };
  }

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
  const tokenHash = hashRefreshToken(rawToken);
  if (useInMemoryStore()) {
    const stored = store.refreshTokens.find((t) => t.tokenHash === tokenHash && !t.revokedAt);
    if (stored) stored.revokedAt = new Date();
    return;
  }
  await prisma.refreshToken.updateMany({ where: { tokenHash, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function getActiveUser(userId: string) {
  if (useInMemoryStore()) {
    const user = store.users.find((u) => u.id === userId);
    if (!user || user.status !== "ACTIVE") throw new AuthError("Akun tidak aktif atau tidak ditemukan", 401, "ACCOUNT_INACTIVE");
    return presentStoreUser(user) as AuthenticatedUser;
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, include: authUserInclude });
  if (!user || user.status !== UserStatus.ACTIVE) throw new AuthError("Akun tidak aktif atau tidak ditemukan", 401, "ACCOUNT_INACTIVE");
  return toAuthenticatedUser(user);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  if (useInMemoryStore()) {
    const user = store.users.find((u) => u.id === userId);
    if (!user || user.status !== "ACTIVE") throw new AuthError("Akun tidak aktif atau tidak ditemukan", 401, "ACCOUNT_INACTIVE");
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new AuthError("Password saat ini salah", 400, "INVALID_CURRENT_PASSWORD");
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    for (const token of store.refreshTokens) {
      if (token.userId === userId && !token.revokedAt) token.revokedAt = new Date();
    }
    recordAudit(userId, "AUTH_CHANGE_PASSWORD", "User", userId);
    return;
  }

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
  if (useInMemoryStore()) {
    const target = store.users.find((u) => u.id === targetUserId);
    if (!target) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
    target.passwordHash = await bcrypt.hash(newPassword, 10);
    for (const token of store.refreshTokens) {
      if (token.userId === targetUserId && !token.revokedAt) token.revokedAt = new Date();
    }
    recordAudit(null, "USER_PASSWORD_RESET", "User", targetUserId);
    return;
  }

  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: targetUserId }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({ where: { userId: targetUserId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
}

export async function requestPasswordReset(email: string) {
  if (useInMemoryStore()) {
    const user = store.users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.status === "ACTIVE");
    if (!user) {
      return { resetToken: null };
    }
    const token = `JSN-${Math.floor(100000 + Math.random() * 900000)}`;
    store.passwordResetTokens.push({
      token,
      userId: user.id,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      usedAt: null,
    });
    recordAudit(user.id, "AUTH_FORGOT_PASSWORD", "User", user.id);
    return { resetToken: token };
  }

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user || user.status !== UserStatus.ACTIVE) {
    return { resetToken: null };
  }
  const token = `JSN-${Math.floor(100000 + Math.random() * 900000)}`;
  await prisma.$transaction([
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashRefreshToken(token),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "AUTH_FORGOT_PASSWORD", entity: "User", entityId: user.id },
    }),
  ]);
  return { resetToken: token };
}

export async function completePasswordReset(token: string, newPassword: string) {
  const normalizedToken = token.trim();
  if (useInMemoryStore()) {
    const record = store.passwordResetTokens.find(
      (item) => item.token === normalizedToken && !item.usedAt && item.expiresAt > new Date(),
    );
    if (!record) {
      throw new AuthError("Kode pemulihan tidak valid atau sudah kedaluwarsa", 400, "INVALID_RESET_TOKEN");
    }
    const user = store.users.find((u) => u.id === record.userId);
    if (!user) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
    record.usedAt = new Date();
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    for (const rt of store.refreshTokens) {
      if (rt.userId === user.id && !rt.revokedAt) rt.revokedAt = new Date();
    }
    recordAudit(user.id, "AUTH_PASSWORD_RECOVERED", "User", user.id);
    return;
  }

  const tokenHash = hashRefreshToken(normalizedToken);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    throw new AuthError("Kode pemulihan tidak valid atau sudah kedaluwarsa", 400, "INVALID_RESET_TOKEN");
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.auditLog.create({
      data: { actorId: record.userId, action: "AUTH_PASSWORD_RECOVERED", entity: "User", entityId: record.userId },
    }),
  ]);
}

export async function updateUserProfile(userId: string, data: { name?: string; phone?: string | null }) {
  if (useInMemoryStore()) {
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
    if (data.name !== undefined) user.name = data.name;
    if (data.phone !== undefined) user.phone = data.phone;
    recordAudit(userId, "PROFILE_UPDATED", "User", userId);
    return presentStoreUser(user) as AuthenticatedUser;
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { ...(data.name !== undefined ? { name: data.name } : {}), ...(data.phone !== undefined ? { phone: data.phone } : {}) },
    include: authUserInclude,
  });
  return toAuthenticatedUser(updated);
}

export async function updateNotificationPreferences(userId: string, preferences: NotificationPreferences) {
  if (useInMemoryStore()) {
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
    user.notificationPreferences = preferences;
    recordAudit(userId, "NOTIFICATION_PREFERENCES_UPDATED", "User", userId);
    return user.notificationPreferences;
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { notificationPreferences: preferences },
    select: { notificationPreferences: true },
  });
  await prisma.auditLog.create({
    data: { actorId: userId, action: "NOTIFICATION_PREFERENCES_UPDATED", entity: "User", entityId: userId },
  });
  return normalizePreferences(updated.notificationPreferences);
}

export class AuthError extends Error {
  constructor(
    public readonly message: string,
    public readonly statusCode: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}
