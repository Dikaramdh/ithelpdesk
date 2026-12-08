import crypto from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import type { AccessTokenPayload } from "./types";

const ACCESS_COOKIE = "jsn_access_token";
const REFRESH_COOKIE = "jsn_refresh_token";

export const authCookies = { access: ACCESS_COOKIE, refresh: REFRESH_COOKIE } as const;

export function signAccessToken(payload: Omit<AccessTokenPayload, "type">) {
  const options: SignOptions = {
    expiresIn: env.accessTokenTtl as SignOptions["expiresIn"],
    issuer: env.jwtIssuer,
    subject: payload.sub,
  };
  return jwt.sign({ ...payload, type: "access" }, env.jwtAccessSecret, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const payload = jwt.verify(token, env.jwtAccessSecret, { issuer: env.jwtIssuer });
  if (typeof payload === "string" || payload.type !== "access" || typeof payload.sub !== "string") {
    throw new Error("Invalid access token");
  }
  return payload as AccessTokenPayload;
}

export function createRefreshToken() {
  const rawToken = crypto.randomBytes(48).toString("base64url");
  return { rawToken, tokenHash: hashRefreshToken(rawToken) };
}

export function hashRefreshToken(rawToken: string) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function refreshTokenExpiry() {
  return new Date(Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000);
}

export function cookieOptions(maxAge: number) {
  const isProduction = env.nodeEnv === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? ("strict" as const) : ("lax" as const),
    domain: env.authCookieDomain,
    path: "/",
    maxAge,
  };
}

export const accessCookieMaxAge = 15 * 60 * 1000;
export const refreshCookieMaxAge = env.refreshTokenDays * 24 * 60 * 60 * 1000;
