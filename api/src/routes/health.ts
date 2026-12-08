import { Router } from "express";
import { prisma } from "../db/prisma";

export const healthRouter = Router();
export const readinessRouter = Router();

healthRouter.get("/", (_request, response) => {
  response.json({ status: "ok", service: "jagat-satwa-helpdesk-api" });
});

readinessRouter.get("/", async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    response.json({
      status: "ok",
      service: "jagat-satwa-helpdesk-api",
      dependencies: { database: "ok" },
    });
  } catch (error) {
    console.error("Database readiness check failed", error);
    response.status(503).json({
      status: "error",
      service: "jagat-satwa-helpdesk-api",
      dependencies: { database: "unavailable" },
    });
  }
});
