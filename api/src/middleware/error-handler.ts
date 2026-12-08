import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AuthError } from "../auth/service";
import { env } from "../config/env";

function isBodySyntaxError(error: unknown): error is SyntaxError & { status?: number } {
  return error instanceof SyntaxError && "status" in error && (error as { status?: number }).status === 400;
}

function isPayloadTooLargeError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const err = error as { type?: string; status?: number; statusCode?: number };
  return err.type === "entity.too.large" || err.status === 413 || err.statusCode === 413;
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    return response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Data request tidak valid",
        details: error.flatten(),
      },
    });
  }

  if (error instanceof AuthError) {
    return response.status(error.statusCode).json({
      error: { code: error.code, message: error.message },
    });
  }

  if (isPayloadTooLargeError(error)) {
    return response.status(413).json({
      error: { code: "PAYLOAD_TOO_LARGE", message: "Ukuran payload melebihi batas maksimum 15 MB" },
    });
  }

  if (isBodySyntaxError(error)) {
    return response.status(400).json({
      error: { code: "INVALID_JSON", message: "Format JSON pada body request tidak valid" },
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return response.status(409).json({
        error: { code: "DUPLICATE_ENTRY", message: "Data dengan nilai unik yang sama sudah terdaftar" },
      });
    }
    if (error.code === "P2025") {
      return response.status(404).json({
        error: { code: "RECORD_NOT_FOUND", message: "Data yang diminta tidak ditemukan" },
      });
    }
    if (error.code === "P2003") {
      return response.status(400).json({
        error: { code: "INVALID_REFERENCE", message: "Referensi relasi data tidak valid" },
      });
    }
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    return response.status(400).json({
      error: { code: "DATABASE_VALIDATION_ERROR", message: "Parameter permintaan basis data tidak valid" },
    });
  }

  console.error(error);
  return response.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message:
        env.nodeEnv === "development" && error instanceof Error
          ? error.message
          : "Terjadi kesalahan pada server",
    },
  });
};
