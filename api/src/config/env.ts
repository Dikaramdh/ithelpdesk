import path from "node:path";
import dotenv from "dotenv";

// Local development keeps one environment file at the workspace root.
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const nodeEnv = process.env.NODE_ENV ?? "development";
const jwtAccessSecret = process.env.JWT_ACCESS_SECRET;
const cloudinaryCloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || undefined;
const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY?.trim() || undefined;
const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || undefined;
const frontendUrls = (process.env.FRONTEND_URL ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const cloudinaryCredentials = [cloudinaryCloudName, cloudinaryApiKey, cloudinaryApiSecret];
if (cloudinaryCredentials.some(Boolean) && !cloudinaryCredentials.every(Boolean)) {
  throw new Error("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be set together");
}

if (nodeEnv === "production") {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be set in production");
  }
  if (!jwtAccessSecret || jwtAccessSecret.length < 32) {
    throw new Error("JWT_ACCESS_SECRET must contain at least 32 characters in production");
  }
  if (!process.env.FRONTEND_URL || frontendUrls.length === 0) {
    throw new Error("FRONTEND_URL must contain an allowed frontend origin in production");
  }
}

export const env = {
  port: Number(process.env.API_PORT ?? 4000),
  frontendUrls,
  nodeEnv,
  jwtAccessSecret: jwtAccessSecret ?? "development-access-secret-change-me",
  jwtIssuer: process.env.JWT_ISSUER ?? "jagat-satwa-helpdesk-api",
  accessTokenTtl: process.env.JWT_ACCESS_TTL ?? "15m",
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS ?? 7),
  authCookieDomain: process.env.AUTH_COOKIE_DOMAIN || undefined,
  cloudinary: {
    cloudName: cloudinaryCloudName,
    apiKey: cloudinaryApiKey,
    apiSecret: cloudinaryApiSecret,
  },
};
