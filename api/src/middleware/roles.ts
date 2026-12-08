import type { NextFunction, Request, Response } from "express";
import { AuthError } from "../auth/service";

export type RoleCode = "EMPLOYEE" | "IT_SUPPORT" | "HEAD_IT" | "SUPERADMIN";

export function requireRoles(...roles: RoleCode[]) {
  return (request: Request, _response: Response, next: NextFunction) => {
    if (!request.auth) return next(new AuthError("Autentikasi diperlukan", 401, "AUTHENTICATION_REQUIRED"));
    if (!roles.includes(request.auth.role.code as RoleCode)) return next(new AuthError("Anda tidak memiliki akses", 403, "FORBIDDEN"));
    next();
  };
}
