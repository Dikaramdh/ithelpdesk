import { Router, type Response } from "express";
import { authCookies, accessCookieMaxAge, cookieOptions, refreshCookieMaxAge } from "../auth/security";
import {
  changePasswordSchema,
  completeResetPasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from "../auth/schemas";
import {
  AuthError,
  authenticate,
  changePassword,
  completePasswordReset,
  getActiveUser,
  requestPasswordReset,
  revokeRefreshToken,
  rotateRefreshToken,
  updateNotificationPreferences,
  updateUserProfile,
} from "../auth/service";
import { presentUser } from "../auth/present-user";
import { requireAuth } from "../middleware/auth";

export const authRouter = Router();

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 15;
const WINDOW_MS = 15 * 60 * 1000;

function checkRateLimit(key: string) {
  const now = Date.now();
  if (loginAttempts.size > 500) {
    for (const [entryKey, value] of loginAttempts.entries()) {
      if (value.resetAt <= now) loginAttempts.delete(entryKey);
    }
  }
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) {
    throw new AuthError("Terlalu banyak percobaan login. Silakan coba lagi dalam beberapa menit.", 429, "TOO_MANY_REQUESTS");
  }
}

authRouter.post("/login", async (request, response) => {
  const input = loginSchema.parse(request.body);
  const limitKey = `${request.ip}:${input.email.toLowerCase()}`;
  checkRateLimit(limitKey);
  const result = await authenticate(input.email, input.password, request.ip);
  loginAttempts.delete(limitKey);
  setAuthCookies(response, result.accessToken, result.refreshToken);
  response.json({ data: { user: presentUser(result.user) } });
});

authRouter.post("/logout", async (request, response) => {
  await revokeRefreshToken(readCookie(request.headers.cookie, authCookies.refresh));
  clearAuthCookies(response);
  response.status(204).send();
});

authRouter.post("/refresh", async (request, response) => {
  const rawRefreshToken = readCookie(request.headers.cookie, authCookies.refresh);
  if (!rawRefreshToken) {
    clearAuthCookies(response);
    return response.status(401).json({ error: { code: "REFRESH_TOKEN_REQUIRED", message: "Refresh token diperlukan" } });
  }
  const result = await rotateRefreshToken(rawRefreshToken);
  setAuthCookies(response, result.accessToken, result.refreshToken);
  response.json({ data: { user: presentUser(result.user) } });
});

authRouter.post("/forgot-password", async (request, response) => {
  const input = forgotPasswordSchema.parse(request.body);
  const { resetToken } = await requestPasswordReset(input.email);
  response.json({
    data: {
      message: "Jika email terdaftar dan aktif, instruksi pemulihan telah dibuat.",
      // In preview/dev without SMTP configured, return previewCode for immediate self-service testing
      previewCode: process.env.SMTP_HOST ? undefined : resetToken,
    },
  });
});

authRouter.post("/reset-password", async (request, response) => {
  const input = completeResetPasswordSchema.parse(request.body);
  await completePasswordReset(input.token, input.newPassword);
  response.json({ data: { message: "Password berhasil dipulihkan. Silakan masuk dengan password baru." } });
});

authRouter.get("/me", requireAuth, async (request, response) => {
  const user = await getActiveUser(request.auth!.id);
  response.json({ data: { user: presentUser(user) } });
});

authRouter.put("/profile", requireAuth, async (request, response) => {
  const input = updateProfileSchema.parse(request.body);
  const user = await updateUserProfile(request.auth!.id, input);
  response.json({ data: { user: presentUser(user) } });
});

authRouter.put("/preferences", requireAuth, async (request, response) => {
  const input = updatePreferencesSchema.parse(request.body);
  const preferences = await updateNotificationPreferences(request.auth!.id, input);
  response.json({ data: { preferences } });
});

authRouter.put("/change-password", requireAuth, async (request, response) => {
  const input = changePasswordSchema.parse(request.body);
  await changePassword(request.auth!.id, input.currentPassword, input.newPassword);
  clearAuthCookies(response);
  response.json({ data: { message: "Password berhasil diubah. Silakan login kembali." } });
});

function setAuthCookies(response: Response, accessToken: string, refreshToken: string) {
  response.cookie(authCookies.access, accessToken, cookieOptions(accessCookieMaxAge));
  response.cookie(authCookies.refresh, refreshToken, cookieOptions(refreshCookieMaxAge));
}

function clearAuthCookies(response: Response) {
  const options = cookieOptions(0);
  response.clearCookie(authCookies.access, options);
  response.clearCookie(authCookies.refresh, options);
}

function readCookie(header: string | undefined, name: string) {
  return header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}
