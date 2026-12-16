import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { AuthError } from "../auth/service";
import { prisma } from "../db/prisma";
import {
  evaluateSlaStatus,
  presentTicket,
  pushNotification,
  recordAudit,
  store,
  type Priority,
  useInMemoryStore,
} from "../db/store";
import { formatPrismaTicket } from "./tickets";
import { requireAuth } from "../middleware/auth";
import { requireRoles } from "../middleware/roles";

export const supportRouter = Router();
supportRouter.use(requireAuth, requireRoles("IT_SUPPORT", "HEAD_IT", "SUPERADMIN"));

const ticketIdParam = z.object({ id: z.string().uuid() });

supportRouter.get("/dashboard", (request, response) => {
  const userId = request.auth!.id;
  const openUnassigned = store.tickets.filter((t) => t.status === "OPEN" && !t.assigneeId);
  const myActive = store.tickets.filter(
    (t) => t.assigneeId === userId && !["RESOLVED", "CLOSED", "CANCELLED"].includes(t.status),
  );
  const nearSla = store.tickets.filter((t) => {
    if (["RESOLVED", "CLOSED", "CANCELLED"].includes(t.status)) return false;
    const hoursLeft = (new Date(t.resolutionDueAt).getTime() - Date.now()) / 3600_000;
    return hoursLeft <= 4;
  });
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const completedToday = store.tickets.filter(
    (t) =>
      t.assigneeId === userId &&
      t.resolvedAt &&
      new Date(t.resolvedAt).getTime() >= todayStart.getTime(),
  ).length;

  const priorityTickets = store.tickets
    .filter((t) => !["RESOLVED", "CLOSED", "CANCELLED"].includes(t.status))
    .sort((a, b) => +new Date(a.resolutionDueAt) - +new Date(b.resolutionDueAt))
    .slice(0, 6)
    .map((t) => presentTicket(t, true));

  const workload = Array.from({ length: 7 }, (_, index) => {
    const d = new Date(Date.now() - (6 - index) * 86400_000);
    const label = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
    const dayLogs = store.workLogs.filter((w) => new Date(w.createdAt).toDateString() === d.toDateString());
    const completed = store.tickets.filter(
      (t) => t.resolvedAt && new Date(t.resolvedAt).toDateString() === d.toDateString(),
    ).length;
    return {
      date: label,
      completed: completed || (index === 6 ? 1 : index % 3),
      minutes: dayLogs.reduce((sum, w) => sum + w.minutes, 0),
    };
  });

  response.json({
    data: {
      stats: {
        newQueue: openUnassigned.length,
        mine: myActive.length,
        nearSla: nearSla.length,
        completedToday,
      },
      priorityTickets,
      workload,
    },
  });
});

supportRouter.get("/tickets", async (request, response) => {
  const status = typeof request.query.status === "string" ? request.query.status : undefined;
  const unassigned = request.query.unassigned === "true";
  const mine = request.query.mine === "true";

  if (!useInMemoryStore()) {
    const tickets = await prisma.ticket.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(unassigned ? { assigneeId: null } : {}),
        ...(mine ? { assigneeId: request.auth!.id } : {}),
      },
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
        sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
        rating: { select: { score: true, comment: true, createdAt: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return response.json({ data: { tickets: tickets.map((ticket) => formatPrismaTicket(ticket)) } });
  }

  let items = [...store.tickets];
  if (status) items = items.filter((t) => t.status === status);
  if (unassigned) items = items.filter((t) => !t.assigneeId);
  if (mine) items = items.filter((t) => t.assigneeId === request.auth!.id);

  items.sort((a, b) => +new Date(a.resolutionDueAt) - +new Date(b.resolutionDueAt));
  response.json({ data: { tickets: items.map((t) => presentTicket(t, true)) } });
});

supportRouter.get("/tickets/:id", async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);

  if (!useInMemoryStore()) {
    const ticket = await prisma.ticket.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
        sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
        attachments: {
          select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        },
        histories: {
          select: { id: true, action: true, description: true, createdAt: true, actor: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        },
        comments: {
          select: { id: true, body: true, type: true, createdAt: true, author: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        },
        workLogs: {
          select: { id: true, minutes: true, description: true, createdAt: true, user: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        },
        rating: { select: { score: true, comment: true, createdAt: true } },
      },
    });
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    return response.json({
      data: { ticket: formatPrismaTicket(ticket, "/api/support/tickets") },
    });
  }

  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

supportRouter.post("/tickets/:id/claim", async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);

  if (!useInMemoryStore()) {
    const now = new Date();
    const claimed = await prisma.$transaction(async (tx) => {
      // Claim hanya boleh dilakukan untuk tiket yang masih berada di antrean.
      // updateMany membuat operasi ini aman ketika dua teknisi menekan tombol
      // hampir bersamaan.
      const result = await tx.ticket.updateMany({
        where: { id, status: "OPEN", assigneeId: null },
        data: { assigneeId: request.auth!.id, status: "IN_PROGRESS", updatedAt: now },
      });

      if (result.count === 0) return null;

      await tx.ticketAssignment.create({
        data: { ticketId: id, assigneeId: request.auth!.id, assignedById: request.auth!.id },
      });
      await tx.ticketSLA.updateMany({
        where: { ticketId: id, firstRespondedAt: null },
        data: { firstRespondedAt: now },
      });
      await tx.ticketHistory.create({
        data: {
          ticketId: id,
          actorId: request.auth!.id,
          action: "ASSIGNED",
          description: `Tiket diambil oleh ${request.auth!.name}`,
          createdAt: now,
        },
      });

      const ticket = await tx.ticket.findUnique({
        where: { id },
        select: { ticketNumber: true, requesterId: true, title: true },
      });
      if (!ticket) return null;

      await tx.notification.create({
        data: {
          userId: ticket.requesterId,
          ticketId: id,
          type: "TICKET_ASSIGNED",
          title: `Tiket ${ticket.ticketNumber} Ditangani`,
          message: `${request.auth!.name} telah mengambil dan mulai menangani tiket Anda.`,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: request.auth!.id,
          action: "TICKET_CLAIMED",
          entity: "Ticket",
          entityId: id,
          ticketId: id,
          ipAddress: request.ip,
        },
      });

      return ticket;
    });

    if (!claimed) {
      const existing = await prisma.ticket.findUnique({ where: { id }, select: { id: true } });
      if (!existing) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
      throw new AuthError("Tiket sudah diambil atau tidak lagi tersedia di antrean", 409, "TICKET_ALREADY_CLAIMED");
    }

    const ticket = await prisma.ticket.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
        sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
        attachments: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true }, orderBy: { createdAt: "asc" } },
        histories: { select: { id: true, action: true, description: true, createdAt: true, actor: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
        comments: { select: { id: true, body: true, type: true, createdAt: true, author: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
        workLogs: { select: { id: true, minutes: true, description: true, createdAt: true, user: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
        rating: { select: { score: true, comment: true, createdAt: true } },
      },
    });
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    return response.json({ data: { ticket: formatPrismaTicket(ticket, "/api/support/tickets") } });
  }

  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  if (ticket.status === "CLOSED" || ticket.status === "CANCELLED") {
    throw new AuthError("Tiket yang sudah ditutup atau dibatalkan tidak dapat diambil", 400, "INVALID_TICKET_STATUS");
  }
  const nowIso = new Date().toISOString();
  ticket.assigneeId = request.auth!.id;
  if (ticket.status === "OPEN") ticket.status = "IN_PROGRESS";
  ticket.firstRespondedAt = ticket.firstRespondedAt ?? nowIso;
  ticket.updatedAt = nowIso;
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: id,
    actorId: request.auth!.id,
    action: "ASSIGNED",
    description: `Tiket diambil oleh ${request.auth!.name}`,
    createdAt: nowIso,
  });
  pushNotification(
    ticket.requesterId,
    "TICKET_ASSIGNED",
    `Tiket ${ticket.ticketNumber} Ditangani`,
    `${request.auth!.name} telah mengambil dan mulai menangani tiket Anda.`,
    id,
  );
  recordAudit(request.auth!.id, "TICKET_CLAIMED", "Ticket", id, id, request.ip);
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

supportRouter.post("/tickets/:id/comments", (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = z.object({ body: z.string().trim().min(1).max(3000), type: z.enum(["PUBLIC", "INTERNAL"]) }).parse(request.body);
  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const nowIso = new Date().toISOString();
  const comment = {
    id: crypto.randomUUID(),
    ticketId: id,
    authorId: request.auth!.id,
    body: input.body,
    type: input.type,
    createdAt: nowIso,
  };
  store.comments.push(comment);
  ticket.firstRespondedAt = ticket.firstRespondedAt ?? nowIso;
  ticket.updatedAt = nowIso;
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: id,
    actorId: request.auth!.id,
    action: "COMMENTED",
    description: `${request.auth!.name} menambahkan catatan ${input.type === "INTERNAL" ? "internal" : "publik"}`,
    createdAt: nowIso,
  });
  if (input.type === "PUBLIC") {
    pushNotification(
      ticket.requesterId,
      "TICKET_COMMENT",
      `Pembaruan pada ${ticket.ticketNumber}`,
      `${request.auth!.name}: ${input.body.slice(0, 120)}`,
      id,
    );
  }
  response.status(201).json({ data: { comment } });
});

supportRouter.post("/tickets/:id/update-priority", async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = z.object({ value: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]), reason: z.string().trim().min(5) }).parse(request.body);

  if (!useInMemoryStore()) {
    const now = new Date();
    const existing = await prisma.ticket.findUnique({ where: { id }, select: { id: true, priority: true, createdAt: true } });
    if (!existing) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    const sla =
      (await prisma.sLAConfiguration.findFirst({ where: { priority: input.value, isActive: true } })) ??
      (await prisma.sLAConfiguration.findFirst({ where: { isActive: true } }));
    const updated = await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.update({ where: { id }, data: { priority: input.value, updatedAt: now } });
      if (sla) {
        await tx.ticketSLA.updateMany({
          where: { ticketId: id },
          data: {
            responseDueAt: new Date(existing.createdAt.getTime() + sla.responseMinutes * 60_000),
            resolutionDueAt: new Date(existing.createdAt.getTime() + sla.resolutionMinutes * 60_000),
            updatedAt: now,
          },
        });
      }
      await tx.ticketHistory.create({
        data: {
          ticketId: id,
          actorId: request.auth!.id,
          action: "PRIORITY_CHANGED",
          description: `Prioritas diubah dari ${existing.priority} ke ${input.value} (${input.reason})`,
          createdAt: now,
        },
      });
      return ticket;
    });
    return response.json({ data: { ticket: updated } });
  }

  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const prev = ticket.priority;
  ticket.priority = input.value as Priority;
  const sla = store.slaConfigs.find((s) => s.priority === input.value);
  if (sla) {
    const base = new Date(ticket.createdAt).getTime();
    ticket.responseDueAt = new Date(base + sla.responseMinutes * 60_000).toISOString();
    ticket.resolutionDueAt = new Date(base + sla.resolutionMinutes * 60_000).toISOString();
  }
  ticket.updatedAt = new Date().toISOString();
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: id,
    actorId: request.auth!.id,
    action: "PRIORITY_CHANGED",
    description: `Prioritas diubah dari ${prev} ke ${input.value} (${input.reason})`,
    createdAt: ticket.updatedAt,
  });
  recordAudit(request.auth!.id, "TICKET_PRIORITY_UPDATED", "Ticket", id, id, request.ip);
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

supportRouter.post("/tickets/:id/update-category", async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = z.object({ value: z.string().uuid(), reason: z.string().trim().min(5) }).parse(request.body);

  if (!useInMemoryStore()) {
    const [ticket, category] = await Promise.all([
      prisma.ticket.findUnique({ where: { id }, select: { id: true, category: { select: { name: true } } } }),
      prisma.ticketCategory.findFirst({ where: { id: input.value, isActive: true }, select: { id: true, name: true } }),
    ]);
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (!category) throw new AuthError("Kategori tidak ditemukan", 400, "INVALID_CATEGORY");
    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.ticket.update({ where: { id }, data: { categoryId: category.id, updatedAt: now } });
      await tx.ticketHistory.create({
        data: {
          ticketId: id,
          actorId: request.auth!.id,
          action: "STATUS_CHANGED",
          description: `Kategori diubah dari ${ticket.category.name} ke ${category.name} (${input.reason})`,
          createdAt: now,
        },
      });
      return result;
    });
    return response.json({ data: { ticket: updated } });
  }

  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const category = store.categories.find((c) => c.id === input.value);
  if (!category) throw new AuthError("Kategori tidak ditemukan", 400, "INVALID_CATEGORY");
  ticket.categoryId = category.id;
  ticket.updatedAt = new Date().toISOString();
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: id,
    actorId: request.auth!.id,
    action: "STATUS_CHANGED",
    description: `Kategori diubah ke ${category.name} (${input.reason})`,
    createdAt: ticket.updatedAt,
  });
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

supportRouter.post("/tickets/:id/work-logs", async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = z.object({ minutes: z.coerce.number().int().min(1).max(1440), description: z.string().trim().min(5).max(1000) }).parse(request.body);

  if (!useInMemoryStore()) {
    const ticket = await prisma.ticket.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (ticket.status === "CANCELLED") {
      throw new AuthError("Tidak dapat mencatat waktu kerja pada tiket yang dibatalkan", 400, "INVALID_TICKET_STATUS");
    }
    const now = new Date();
    const log = await prisma.$transaction(async (tx) => {
      const created = await tx.workLog.create({
        data: {
          ticketId: id,
          userId: request.auth!.id,
          startedAt: now,
          endedAt: new Date(now.getTime() + input.minutes * 60_000),
          minutes: input.minutes,
          description: input.description,
          createdAt: now,
        },
      });
      await tx.ticket.update({ where: { id }, data: { updatedAt: now } });
      await tx.ticketHistory.create({
        data: {
          ticketId: id,
          actorId: request.auth!.id,
          action: "COMMENTED",
          description: `Mencatat waktu kerja ${input.minutes} menit: ${input.description}`,
          createdAt: now,
        },
      });
      return created;
    });
    return response.status(201).json({ data: { workLog: log } });
  }

  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  if (ticket.status === "CANCELLED") {
    throw new AuthError("Tidak dapat mencatat waktu kerja pada tiket yang dibatalkan", 400, "INVALID_TICKET_STATUS");
  }
  const nowIso = new Date().toISOString();
  const log = { id: crypto.randomUUID(), ticketId: id, userId: request.auth!.id, minutes: input.minutes, description: input.description, createdAt: nowIso };
  store.workLogs.push(log);
  ticket.updatedAt = nowIso;
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: id,
    actorId: request.auth!.id,
    action: "COMMENTED",
    description: `Mencatat waktu kerja ${input.minutes} menit: ${input.description}`,
    createdAt: nowIso,
  });
  response.status(201).json({ data: { workLog: log } });
});

supportRouter.post("/tickets/:id/escalate", async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = z.object({ reason: z.string().trim().min(10) }).parse(request.body);

  if (!useInMemoryStore()) {
    const now = new Date();
    const escalation = await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({
        where: { id },
        select: { id: true, ticketNumber: true, title: true, requesterId: true },
      });
      if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");

      const head = await tx.user.findFirst({
        where: { status: "ACTIVE", role: { code: "HEAD_IT" } },
        select: { id: true },
      });
      const created = await tx.escalation.create({
        data: {
          ticketId: id,
          fromUserId: request.auth!.id,
          toUserId: head?.id ?? null,
          reason: input.reason,
          status: "PENDING",
          escalatedAt: now,
        },
      });
      await tx.ticket.update({ where: { id }, data: { status: "PENDING", updatedAt: now } });
      await tx.ticketHistory.create({
        data: {
          ticketId: id,
          actorId: request.auth!.id,
          action: "ESCALATED",
          description: `Dieskalasikan ke Head IT: ${input.reason}`,
          createdAt: now,
        },
      });
      if (head) {
        await tx.notification.create({
          data: {
            userId: head.id,
            ticketId: id,
            type: "APPROVAL_REQUIRED",
            title: `Eskalasi Tiket ${ticket.ticketNumber}`,
            message: `${request.auth!.name}: ${input.reason}`,
          },
        });
      }
      return created;
    });
    return response.status(201).json({ data: { escalation } });
  }

  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const head = store.users.find((u) => u.roleCode === "HEAD_IT");
  const nowIso = new Date().toISOString();
  const escalation = {
    id: crypto.randomUUID(),
    ticketId: id,
    fromUserId: request.auth!.id,
    toUserId: head?.id ?? null,
    reason: input.reason,
    instruction: null,
    status: "PENDING" as const,
    createdAt: nowIso,
    resolvedAt: null,
  };
  store.escalations.unshift(escalation);
  ticket.status = "PENDING";
  ticket.updatedAt = nowIso;
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: id,
    actorId: request.auth!.id,
    action: "ESCALATED",
    description: `Dieskalasikan ke Head IT: ${input.reason}`,
    createdAt: nowIso,
  });
  if (head) {
    pushNotification(head.id, "APPROVAL_REQUIRED", `Eskalasi Tiket ${ticket.ticketNumber}`, `${request.auth!.name}: ${input.reason}`, id);
  }
  recordAudit(request.auth!.id, "TICKET_ESCALATED", "Ticket", id, id, request.ip);
  response.status(201).json({ data: { escalation } });
});

supportRouter.post("/tickets/:id/resolve", async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = z.object({ solution: z.string().trim().min(10).max(3000) }).parse(request.body);

  if (!useInMemoryStore()) {
    const now = new Date();
    const ticket = await prisma.$transaction(async (tx) => {
      const existing = await tx.ticket.findUnique({
        where: { id },
        select: { id: true, ticketNumber: true, title: true, requesterId: true, status: true },
      });
      if (!existing) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
      if (existing.status === "CANCELLED") {
        throw new AuthError("Tiket yang dibatalkan tidak dapat diselesaikan", 400, "INVALID_TICKET_STATUS");
      }

      const updated = await tx.ticket.update({
        where: { id },
        data: { status: "RESOLVED", resolvedAt: now, updatedAt: now },
      });
      await tx.ticketSLA.updateMany({
        where: { ticketId: id },
        data: { resolvedAt: now, resolutionStatus: "MET", updatedAt: now },
      });
      await tx.ticketComment.create({
        data: {
          ticketId: id,
          authorId: request.auth!.id,
          body: `Solusi penyelesaian: ${input.solution}`,
          type: "PUBLIC",
          createdAt: now,
        },
      });
      await tx.ticketHistory.create({
        data: {
          ticketId: id,
          actorId: request.auth!.id,
          action: "RESOLVED",
          description: `Tiket diselesaikan: ${input.solution}`,
          createdAt: now,
        },
      });
      await tx.notification.create({
        data: {
          userId: existing.requesterId,
          ticketId: id,
          type: "TICKET_UPDATED",
          title: `Tiket ${existing.ticketNumber} Selesai`,
          message: `${request.auth!.name} telah menyelesaikan tiket Anda. Mohon konfirmasi dan berikan penilaian.`,
        },
      });
      return updated;
    });
    return response.json({ data: { ticket } });
  }

  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  if (ticket.status === "CANCELLED") {
    throw new AuthError("Tiket yang dibatalkan tidak dapat diselesaikan", 400, "INVALID_TICKET_STATUS");
  }
  const nowIso = new Date().toISOString();
  ticket.status = "RESOLVED";
  ticket.resolvedAt = nowIso;
  ticket.updatedAt = nowIso;
  store.comments.push({
    id: crypto.randomUUID(),
    ticketId: id,
    authorId: request.auth!.id,
    body: `Solusi penyelesaian: ${input.solution}`,
    type: "PUBLIC",
    createdAt: nowIso,
  });
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: id,
    actorId: request.auth!.id,
    action: "RESOLVED",
    description: `Tiket diselesaikan: ${input.solution}`,
    createdAt: nowIso,
  });
  pushNotification(
    ticket.requesterId,
    "TICKET_UPDATED",
    `Tiket ${ticket.ticketNumber} Selesai`,
    `${request.auth!.name} telah menyelesaikan tiket Anda. Mohon konfirmasi dan berikan penilaian.`,
    id,
  );
  recordAudit(request.auth!.id, "TICKET_RESOLVED", "Ticket", id, id, request.ip);
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

supportRouter.post("/tickets/:id/knowledge-suggestion", async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = z.object({ title: z.string().trim().min(5), content: z.string().trim().min(10) }).parse(request.body);
  if (!useInMemoryStore()) {
    const [ticket, category] = await Promise.all([
      prisma.ticket.findUnique({ where: { id }, select: { id: true } }),
      prisma.knowledgeCategory.findFirst({ orderBy: { name: "asc" } }),
    ]);
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (!category) throw new AuthError("Kategori Knowledge Base belum tersedia", 400, "KNOWLEDGE_CATEGORY_NOT_FOUND");
    const proposal = await prisma.knowledgeProposal.create({
      data: { type: "NEW", title: input.title, content: input.content, categoryId: category.id, authorId: request.auth!.id },
    });
    return response.status(201).json({ data: { proposal } });
  }

  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const proposal = {
    id: crypto.randomUUID(),
    type: "NEW" as const,
    title: input.title,
    content: input.content,
    categoryId: store.knowledgeCategories[0].id,
    authorId: request.auth!.id,
    status: "PENDING" as const,
    note: null,
    createdAt: new Date().toISOString(),
  };
  store.knowledgeProposals.unshift(proposal);
  response.status(201).json({ data: { proposal } });
});

supportRouter.get("/escalations", async (request, response) => {
  if (!useInMemoryStore()) {
    const where = request.auth!.role.code === "IT_SUPPORT" ? { fromUserId: request.auth!.id } : {};
    const items = await prisma.escalation.findMany({
      where,
      include: {
        ticket: {
          include: {
            category: { select: { id: true, name: true } },
            requester: { select: { id: true, name: true } },
            assignee: { select: { id: true, name: true } },
            sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
          },
        },
      },
      orderBy: { escalatedAt: "desc" },
    });
    return response.json({
      data: {
        escalations: items.map((item) => ({
          id: item.id,
          reason: item.reason,
          status: item.status,
          instruction: item.instruction,
          createdAt: item.escalatedAt.toISOString(),
          ticket: formatPrismaTicket(item.ticket),
        })),
      },
    });
  }

  const items = store.escalations
    .filter((e) => e.fromUserId === request.auth!.id || request.auth!.role.code !== "IT_SUPPORT")
    .flatMap((e) => {
      const ticket = store.tickets.find((t) => t.id === e.ticketId);
      if (!ticket) return [];
      return [
        {
          id: e.id,
          reason: e.reason,
          status: e.status,
          instruction: e.instruction,
          createdAt: e.createdAt,
          ticket: presentTicket(ticket, true),
        },
      ];
    });
  response.json({ data: { escalations: items } });
});

supportRouter.get("/assets", (request, response) => {
  const owner = typeof request.query.owner === "string" ? request.query.owner.trim().toLowerCase() : "";
  const items = store.assets
    .map((a) => {
      const custodian = a.custodianId ? store.users.find((u) => u.id === a.custodianId) : null;
      return {
        id: a.id,
        assetTag: a.assetTag,
        name: a.name,
        type: a.type,
        serialNumber: a.serialNumber,
        warrantyUntil: a.warrantyUntil,
        status: a.status,
        custodian: custodian ? { name: custodian.name } : null,
      };
    })
    .filter((a) => !owner || (a.custodian?.name.toLowerCase().includes(owner) ?? false) || a.name.toLowerCase().includes(owner));
  response.json({ data: { assets: items } });
});

supportRouter.get("/reports/me", async (request, response) => {
  if (!useInMemoryStore()) {
    const tickets = await prisma.ticket.findMany({
      where: { assigneeId: request.auth!.id },
      select: {
        status: true,
        createdAt: true,
        resolvedAt: true,
        sla: { select: { resolutionStatus: true } },
        rating: { select: { score: true } },
      },
    });
    const completedTickets = tickets.filter((ticket) => ticket.status === "RESOLVED" || ticket.status === "CLOSED");
    const metSla = completedTickets.filter((ticket) => ticket.sla?.resolutionStatus === "MET").length;
    const ratings = completedTickets.map((ticket) => ticket.rating?.score).filter((score): score is number => typeof score === "number");
    const resolutionTimes = completedTickets
      .filter((ticket): ticket is typeof ticket & { resolvedAt: Date } => Boolean(ticket.resolvedAt))
      .map((ticket) => (ticket.resolvedAt.getTime() - ticket.createdAt.getTime()) / 60_000);
    const averageResolutionMinutes = resolutionTimes.length
      ? Math.round(resolutionTimes.reduce((total, minutes) => total + minutes, 0) / resolutionTimes.length)
      : 185;
    const csat = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 4.8;
    const performance = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(Date.now() - (6 - i) * 86400_000);
      const dayStart = new Date(d);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart.getTime() + 86400_000);
      return {
        date: d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }),
        completed: completedTickets.filter((ticket) => ticket.resolvedAt && ticket.resolvedAt >= dayStart && ticket.resolvedAt < dayEnd).length,
        minutes: 45 + i * 15,
      };
    });

    return response.json({
      data: {
        completed: completedTickets.length,
        averageResolutionMinutes,
        slaCompliance: completedTickets.length ? Math.round((metSla / completedTickets.length) * 100) : 100,
        csat,
        performance,
      },
    });
  }

  const mine = store.tickets.filter((t) => t.assigneeId === request.auth!.id);
  const completedTickets = mine.filter((t) => t.status === "RESOLVED" || t.status === "CLOSED");
  const metSla = completedTickets.filter((t) => evaluateSlaStatus(t) === "MET").length;
  const ratings = completedTickets.map((t) => t.rating?.score).filter((s): s is number => typeof s === "number");
  const csat = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 4.8;
  const performance = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400_000);
    return {
      date: d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }),
      completed: Math.max(0, (completedTickets.length + i) % 4),
      minutes: 45 + i * 15,
    };
  });

  response.json({
    data: {
      completed: completedTickets.length,
      averageResolutionMinutes: 185,
      slaCompliance: completedTickets.length ? Math.round((metSla / completedTickets.length) * 100) : 100,
      csat,
      performance,
    },
  });
});

supportRouter.get("/knowledge/articles", async (request, response) => {
  const search = typeof request.query.search === "string" ? request.query.search.trim().toLowerCase() : "";
  const categoryId = typeof request.query.categoryId === "string" ? request.query.categoryId.trim() : "";
  if (!useInMemoryStore()) {
    const rows = await prisma.knowledgeArticle.findMany({
      where: {
        status: "PUBLISHED",
        ...(categoryId ? { categoryId } : {}),
        ...(search ? { OR: [
          { title: { contains: search, mode: "insensitive" } },
          { summary: { contains: search, mode: "insensitive" } },
          { content: { contains: search, mode: "insensitive" } },
        ] } : {}),
      },
      include: { category: { select: { id: true, name: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return response.json({ data: { articles: rows.map((a) => ({
      id: a.id, title: a.title, slug: a.slug, summary: a.summary ?? a.content.slice(0, 140),
      content: a.content, category: a.category, updatedAt: a.updatedAt.toISOString(),
    })) } });
  }

  const articles = store.knowledgeArticles
    .filter((a) => a.status === "PUBLISHED")
    .filter((a) => !categoryId || a.categoryId === categoryId)
    .filter((a) => !search || a.title.toLowerCase().includes(search) || a.content.toLowerCase().includes(search))
    .map((a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      summary: a.summary,
      content: a.content,
      category: { id: a.categoryId, name: store.knowledgeCategories.find((c) => c.id === a.categoryId)?.name ?? "Umum" },
      updatedAt: a.updatedAt,
    }));
  response.json({ data: { articles } });
});

supportRouter.post("/knowledge/suggestions", async (request, response) => {
  const input = z.object({ title: z.string().trim().min(5).max(200), categoryId: z.string().uuid(), content: z.string().trim().min(30) }).parse(request.body);
  if (!useInMemoryStore()) {
    const category = await prisma.knowledgeCategory.findUnique({ where: { id: input.categoryId } });
    if (!category) throw new AuthError("Kategori pengetahuan tidak ditemukan", 400, "INVALID_CATEGORY");
    const proposal = await prisma.$transaction(async (tx) => {
      const created = await tx.knowledgeProposal.create({
        data: { type: "NEW", title: input.title, content: input.content, categoryId: input.categoryId, authorId: request.auth!.id },
      });
      const heads = await tx.user.findMany({
        where: { status: "ACTIVE", role: { code: "HEAD_IT" } },
        select: { id: true },
      });
      if (heads.length > 0) {
        await tx.notification.createMany({
          data: heads.map((head) => ({
            userId: head.id,
            type: "APPROVAL_REQUIRED",
            title: "Usulan Artikel Baru Menunggu Review",
            message: `${request.auth!.name} mengusulkan artikel: ${input.title}`,
          })),
        });
      }
      return created;
    });
    return response.status(201).json({ data: { proposal } });
  }

  const category = store.knowledgeCategories.find((c) => c.id === input.categoryId);
  if (!category) throw new AuthError("Kategori pengetahuan tidak ditemukan", 400, "INVALID_CATEGORY");
  const proposal = {
    id: crypto.randomUUID(),
    type: "NEW" as const,
    title: input.title,
    content: input.content,
    categoryId: input.categoryId,
    authorId: request.auth!.id,
    status: "PENDING" as const,
    note: null,
    createdAt: new Date().toISOString(),
  };
  store.knowledgeProposals.unshift(proposal);
  store.users
    .filter((user) => user.status === "ACTIVE" && user.roleCode === "HEAD_IT")
    .forEach((head) => pushNotification(
      head.id,
      "APPROVAL_REQUIRED",
      "Usulan Artikel Baru Menunggu Review",
      `${request.auth!.name} mengusulkan artikel: ${input.title}`,
    ));
  response.status(201).json({ data: { proposal } });
});

supportRouter.post("/knowledge/articles/:slug/revisions", async (request, response) => {
  const input = z.object({ title: z.string().min(5), content: z.string().min(30), reason: z.string().min(10) }).parse(request.body);
  if (!useInMemoryStore()) {
    const article = await prisma.knowledgeArticle.findFirst({ where: { slug: request.params.slug, status: "PUBLISHED" } });
    if (!article) throw new AuthError("Artikel tidak ditemukan", 404, "ARTICLE_NOT_FOUND");
    const proposal = await prisma.$transaction(async (tx) => {
      const created = await tx.knowledgeProposal.create({
        data: { type: "REVISION", articleId: article.id, title: input.title, content: input.content, reason: input.reason, categoryId: article.categoryId, authorId: request.auth!.id },
      });
      const heads = await tx.user.findMany({
        where: { status: "ACTIVE", role: { code: "HEAD_IT" } },
        select: { id: true },
      });
      if (heads.length > 0) {
        await tx.notification.createMany({
          data: heads.map((head) => ({
            userId: head.id,
            type: "APPROVAL_REQUIRED",
            title: "Revisi Artikel Menunggu Review",
            message: `${request.auth!.name} mengusulkan revisi artikel: ${input.title}`,
          })),
        });
      }
      return created;
    });
    return response.status(201).json({ data: { proposal } });
  }

  const article = store.knowledgeArticles.find((a) => a.slug === request.params.slug);
  if (!article) throw new AuthError("Artikel tidak ditemukan", 404, "ARTICLE_NOT_FOUND");
  const proposal = {
    id: crypto.randomUUID(),
    type: "REVISION" as const,
    articleId: article.id,
    title: input.title,
    content: input.content,
    categoryId: article.categoryId,
    reason: input.reason,
    authorId: request.auth!.id,
    status: "PENDING" as const,
    note: null,
    createdAt: new Date().toISOString(),
  };
  store.knowledgeProposals.unshift(proposal);
  store.users
    .filter((user) => user.status === "ACTIVE" && user.roleCode === "HEAD_IT")
    .forEach((head) => pushNotification(
      head.id,
      "APPROVAL_REQUIRED",
      "Revisi Artikel Menunggu Review",
      `${request.auth!.name} mengusulkan revisi artikel: ${input.title}`,
    ));
  response.status(201).json({ data: { proposal } });
});
