import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { requireAuth } from "../middleware/auth";

const ticketListQuerySchema = z.object({
  mine: z.literal("true").optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const ticketRouter = Router();

ticketRouter.get("/", requireAuth, async (request, response) => {
  const { limit } = ticketListQuerySchema.parse(request.query);
  const tickets = await prisma.ticket.findMany({
    where: { requesterId: request.auth!.id },
    select: {
      id: true,
      ticketNumber: true,
      title: true,
      description: true,
      status: true,
      priority: true,
      createdAt: true,
      updatedAt: true,
      category: { select: { id: true, name: true } },
      assignee: { select: { id: true, name: true } },
      sla: { select: { resolutionDueAt: true, resolutionStatus: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit ?? 20,
  });

  response.json({ data: { tickets } });
});
