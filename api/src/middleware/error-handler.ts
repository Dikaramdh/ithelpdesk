import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AuthError } from "../auth/service";
import { env } from "../config/env";

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Data request tidak valid", details: error.flatten() } });
  if (error instanceof AuthError) return response.status(error.statusCode).json({ error: { code: error.code, message: error.message } });
  console.error(error);
  return response.status(500).json({ error: { code: "INTERNAL_SERVER_ERROR", message: env.nodeEnv === "development" && error instanceof Error ? error.message : "Terjadi kesalahan pada server" } });
};
