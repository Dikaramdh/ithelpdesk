import type { NextFunction, Request, Response } from "express";
import { authCookies, verifyAccessToken } from "../auth/security";
import { AuthError, getActiveUser } from "../auth/service";

export async function requireAuth(request: Request, _response: Response, next: NextFunction) {
  try {
    const token = readCookie(request.headers.cookie, authCookies.access);
    if (!token) throw new AuthError("Autentikasi diperlukan", 401, "AUTHENTICATION_REQUIRED");
    const payload = verifyAccessToken(token);
    request.auth = await getActiveUser(payload.sub);
    next();
  } catch (error) {
    next(error instanceof AuthError ? error : new AuthError("Access token tidak valid atau kedaluwarsa", 401, "INVALID_ACCESS_TOKEN"));
  }
}

function readCookie(header: string | undefined, name: string) {
  return header?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
}
