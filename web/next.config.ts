import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const rootEnvPath = path.resolve(__dirname, "..", ".env");
if (fs.existsSync(rootEnvPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(rootEnvPath);
}

const frontendHosts = (process.env.FRONTEND_URL ?? "")
  .split(",")
  .map((entry) => {
    try {
      return entry.trim() ? new URL(entry.trim()).hostname : "";
    } catch {
      return "";
    }
  })
  .filter(Boolean);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  allowedDevOrigins: [
    "localhost",
    "**.localhost",
    "127.0.0.1",
    "**.run.app",
    "**.a.run.app",
    "**.googleusercontent.com",
    "**.scf.usercontent.com",
    "**.web.app",
    "**.firebaseapp.com",
    ...frontendHosts,
  ],
  async rewrites() {
    if (process.env.NODE_ENV !== "development" && !process.env.API_URL) return [];

    const apiUrl = (process.env.API_URL ?? "http://localhost:4000").replace(/\/+$/, "");
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
