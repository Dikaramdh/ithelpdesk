import { Router, type Response } from "express";
import { authCookies, accessCookieMaxAge, cookieOptions, refreshCookieMaxAge } from "../auth/security";
import { changePasswordSchema, loginSchema } from "../auth/schemas";
import { authenticate, changePassword, getActiveUser, revokeRefreshToken, rotateRefreshToken } from "../auth/service";
import { presentUser } from "../auth/present-user";
import { requireAuth } from "../middleware/auth";

export const authRouter = Router();

authRouter.post("/login", async (request, response) => {
  const input = loginSchema.parse(request.body);
  const result = await authenticate(input.email, input.password);
  setAuthCookies(response, result.accessToken, result.refreshToken);
  response.json({ data: { user: result.user } });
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
  response.json({ data: { user: result.user } });
});

authRouter.get("/me", requireAuth, async (request, response) => {
  const user = await getActiveUser(request.auth!.id);
  response.json({ data: { user: presentUser(user) } });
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
  return header?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
}
