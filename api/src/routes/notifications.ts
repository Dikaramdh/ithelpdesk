import { Router } from "express";
import { prisma } from "../db/prisma";
import { requireAuth } from "../middleware/auth";

export const notificationRouter = Router();

notificationRouter.get("/unread-count", requireAuth, async (request, response) => {
  const unreadCount = await prisma.notification.count({
    where: { userId: request.auth!.id, readAt: null },
  });

  response.json({ data: { unreadCount } });
});
