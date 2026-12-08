import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { store, useInMemoryStore } from "../db/store";
import { requireAuth } from "../middleware/auth";

export const notificationRouter = Router();

notificationRouter.get("/unread-count", requireAuth, async (request, response) => {
  if (useInMemoryStore()) {
    const unreadCount = store.notifications.filter((n) => n.userId === request.auth!.id && !n.readAt).length;
    return response.json({ data: { unreadCount } });
  }
  const unreadCount = await prisma.notification.count({
    where: { userId: request.auth!.id, readAt: null },
  });
  response.json({ data: { unreadCount } });
});

notificationRouter.get("/", requireAuth, async (request, response) => {
  if (useInMemoryStore()) {
    const items = store.notifications
      .filter((n) => n.userId === request.auth!.id)
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    return response.json({ data: { notifications: items } });
  }
  const notifications = await prisma.notification.findMany({
    where: { userId: request.auth!.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  response.json({ data: { notifications } });
});

notificationRouter.post("/read-all", requireAuth, async (request, response) => {
  const nowIso = new Date().toISOString();
  if (useInMemoryStore()) {
    for (const item of store.notifications) {
      if (item.userId === request.auth!.id && !item.readAt) {
        item.readAt = nowIso;
      }
    }
    return response.json({ data: { updated: true } });
  }
  await prisma.notification.updateMany({
    where: { userId: request.auth!.id, readAt: null },
    data: { readAt: new Date() },
  });
  response.json({ data: { updated: true } });
});

notificationRouter.post("/:id/read", requireAuth, async (request, response) => {
  const id = z.string().uuid().parse(request.params.id);
  if (useInMemoryStore()) {
    const item = store.notifications.find((n) => n.id === id && n.userId === request.auth!.id);
    if (item && !item.readAt) item.readAt = new Date().toISOString();
    return response.json({ data: { notification: item ?? null } });
  }
  await prisma.notification.updateMany({
    where: { id, userId: request.auth!.id, readAt: null },
    data: { readAt: new Date() },
  });
  response.json({ data: { updated: true } });
});
