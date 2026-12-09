import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { AuthError } from "../auth/service";
import { prisma } from "../db/prisma";
import { nextTicketNumber } from "../db/ticket-number";
import {
  generateTicketNumber,
  presentTicket,
  pushNotification,
  recordAudit,
  store,
  useInMemoryStore,
} from "../db/store";
import { requireAuth } from "../middleware/auth";

const ticketListQuerySchema = z.object({
  mine: z.literal("true").optional(),
  status: z.enum(["OPEN", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED", "CANCELLED"]).optional(),
  unrated: z.literal("true").optional(),
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const createTicketSchema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter").max(200),
  categoryId: z.string().uuid("Kategori tidak valid"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  description: z.string().trim().min(20, "Deskripsi minimal 20 karakter").max(5000),
});

const commentSchema = z.object({
  body: z.string().trim().min(1, "Komentar tidak boleh kosong").max(2000),
});

const ratingSchema = z.object({
  score: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

const ticketIdParam = z.object({ id: z.string().uuid() });

export function formatPrismaTicket(
  ticket: {
    id: string;
    ticketNumber: string;
    title: string;
    description: string;
    status: string;
    priority: string;
    createdAt: Date;
    updatedAt: Date;
    category: { id: string; name: string };
    requester?: { id: string; name: string } | null;
    assignee: { id: string; name: string } | null;
    sla: { responseDueAt: Date; resolutionDueAt: Date; resolutionStatus: string } | null;
    attachments?: Array<{
      id: string;
      fileName: string;
      mimeType: string;
      sizeBytes: bigint | number;
      createdAt: Date;
    }>;
    histories?: Array<{
      id: string;
      action: string;
      description: string | null;
      createdAt: Date;
      actor: { name: string } | null;
    }>;
    comments?: Array<{
      id: string;
      body: string;
      type: string;
      createdAt: Date;
      author: { name: string } | null;
    }>;
    workLogs?: Array<{
      id: string;
      minutes: number;
      description: string;
      createdAt: Date;
      user: { name: string };
    }>;
    rating?: { score: number; comment: string | null; createdAt: Date } | null;
  },
  baseAttachmentPath = "/api/tickets",
) {
  return {
    id: ticket.id,
    ticketNumber: ticket.ticketNumber,
    title: ticket.title,
    description: ticket.description,
    status: ticket.status,
    priority: ticket.priority,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    category: ticket.category,
    requester: ticket.requester ?? undefined,
    assignee: ticket.assignee,
    sla: ticket.sla
      ? {
          responseDueAt: ticket.sla.responseDueAt.toISOString(),
          resolutionDueAt: ticket.sla.resolutionDueAt.toISOString(),
          resolutionStatus: ticket.sla.resolutionStatus,
        }
      : null,
    attachments: (ticket.attachments ?? []).map((a) => ({
      id: a.id,
      fileName: a.fileName,
      mimeType: a.mimeType,
      sizeBytes: Number(a.sizeBytes),
      url: `${baseAttachmentPath}/${ticket.id}/attachments/${a.id}/download`,
    })),
    histories: (ticket.histories ?? []).map((h) => ({
      id: h.id,
      action: h.action,
      description: h.description ?? "",
      createdAt: h.createdAt.toISOString(),
      actor: h.actor,
    })),
    comments: (ticket.comments ?? []).map((c) => ({
      id: c.id,
      body: c.body,
      type: c.type,
      createdAt: c.createdAt.toISOString(),
      author: c.author,
    })),
    workLogs: (ticket.workLogs ?? []).map((w) => ({
      id: w.id,
      minutes: w.minutes,
      description: w.description,
      createdAt: w.createdAt.toISOString(),
      user: w.user,
    })),
    rating: ticket.rating
      ? {
          score: ticket.rating.score,
          comment: ticket.rating.comment,
          createdAt: ticket.rating.createdAt.toISOString(),
        }
      : null,
  };
}

export const ticketCategoryRouter = Router();
ticketCategoryRouter.get("/", requireAuth, async (_request, response) => {
  if (useInMemoryStore()) {
    return response.json({ data: { categories: store.categories } });
  }
  const categories = await prisma.ticketCategory.findMany({
    where: { isActive: true },
    select: { id: true, code: true, name: true },
    orderBy: { name: "asc" },
  });
  response.json({ data: { categories } });
});

export const ticketRouter = Router();

ticketRouter.get("/", requireAuth, async (request, response) => {
  const query = ticketListQuerySchema.parse(request.query);

  if (useInMemoryStore()) {
    let items = store.tickets.filter((t) => t.requesterId === request.auth!.id);
    if (query.status) items = items.filter((t) => t.status === query.status);
    if (query.unrated === "true") items = items.filter((t) => !t.rating);
    if (query.search) {
      const q = query.search.toLowerCase();
      items = items.filter((t) => t.title.toLowerCase().includes(q) || t.ticketNumber.toLowerCase().includes(q));
    }
    const tickets = items
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
      .slice(0, query.limit ?? 50)
      .map((t) => presentTicket(t, false));
    return response.json({ data: { tickets } });
  }

  const search = query.search?.trim();
  const rows = await prisma.ticket.findMany({
    where: {
      requesterId: request.auth!.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.unrated === "true" ? { rating: null } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { ticketNumber: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      category: { select: { id: true, name: true } },
      requester: { select: { id: true, name: true } },
      assignee: { select: { id: true, name: true } },
      sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
      rating: { select: { score: true, comment: true, createdAt: true } },
    },
    orderBy: { createdAt: "desc" },
    take: query.limit ?? 50,
  });

  response.json({ data: { tickets: rows.map((t) => formatPrismaTicket(t)) } });
});

ticketRouter.post("/", requireAuth, async (request, response) => {
  const input = createTicketSchema.parse(request.body);

  if (useInMemoryStore()) {
    const category = store.categories.find((c) => c.id === input.categoryId);
    if (!category) throw new AuthError("Kategori tiket tidak ditemukan", 400, "INVALID_CATEGORY");
    const sla = store.slaConfigs.find((s) => s.priority === input.priority) ?? store.slaConfigs[1];
    const createdAt = new Date();
    const user = store.users.find((u) => u.id === request.auth!.id);
    const ticketId = crypto.randomUUID();
    const ticketNumber = generateTicketNumber();

    const newTicket = {
      id: ticketId,
      ticketNumber,
      title: input.title,
      description: input.description,
      status: "OPEN" as const,
      priority: input.priority,
      requesterId: request.auth!.id,
      assigneeId: null,
      departmentId: user?.departmentId ?? null,
      categoryId: input.categoryId,
      slaConfigId: sla.id,
      responseDueAt: new Date(createdAt.getTime() + sla.responseMinutes * 60_000).toISOString(),
      resolutionDueAt: new Date(createdAt.getTime() + sla.resolutionMinutes * 60_000).toISOString(),
      firstRespondedAt: null,
      resolvedAt: null,
      closedAt: null,
      createdAt: createdAt.toISOString(),
      updatedAt: createdAt.toISOString(),
      rating: null,
    };

    store.tickets.unshift(newTicket);
    store.histories.unshift({
      id: crypto.randomUUID(),
      ticketId,
      actorId: request.auth!.id,
      action: "CREATED",
      description: `Tiket dibuat oleh ${request.auth!.name}`,
      createdAt: createdAt.toISOString(),
    });

    for (const support of store.users.filter((u) => u.roleCode === "IT_SUPPORT" && u.status === "ACTIVE")) {
      pushNotification(
        support.id,
        input.priority === "CRITICAL" ? "SLA_WARNING" : "TICKET_UPDATED",
        `Tiket Baru ${ticketNumber}`,
        `${request.auth!.name} membuat tiket: ${input.title}`,
        ticketId,
      );
    }
    for (const head of store.users.filter((u) => (u.roleCode === "HEAD_IT" || u.roleCode === "SUPERADMIN") && u.status === "ACTIVE")) {
      pushNotification(head.id, "TICKET_UPDATED", `Tiket Baru ${ticketNumber}`, `${request.auth!.name} membuat tiket: ${input.title}`, ticketId);
    }

    recordAudit(request.auth!.id, "TICKET_CREATED", "Ticket", ticketId, ticketId, request.ip);
    return response.status(201).json({ data: { ticket: presentTicket(newTicket, false) } });
  }

  const category = await prisma.ticketCategory.findFirst({ where: { id: input.categoryId, isActive: true } });
  if (!category) throw new AuthError("Kategori tiket tidak ditemukan", 400, "INVALID_CATEGORY");

  const slaConfig =
    (await prisma.sLAConfiguration.findFirst({ where: { priority: input.priority, isActive: true } })) ??
    (await prisma.sLAConfiguration.findFirst({ where: { isActive: true } }));

  const created = await prisma.$transaction(async (tx) => {
    const ticketNumber = await nextTicketNumber(tx);
    const requester = await tx.user.findUnique({ where: { id: request.auth!.id }, select: { departmentId: true } });
    const now = new Date();
    const ticket = await tx.ticket.create({
      data: {
        ticketNumber,
        title: input.title,
        description: input.description,
        priority: input.priority,
        status: "OPEN",
        requesterId: request.auth!.id,
        departmentId: requester?.departmentId ?? null,
        categoryId: input.categoryId,
        ...(slaConfig
          ? {
              sla: {
                create: {
                  configurationId: slaConfig.id,
                  responseDueAt: new Date(now.getTime() + slaConfig.responseMinutes * 60_000),
                  resolutionDueAt: new Date(now.getTime() + slaConfig.resolutionMinutes * 60_000),
                },
              },
            }
          : {}),
        histories: {
          create: {
            actorId: request.auth!.id,
            action: "CREATED",
            description: `Tiket dibuat oleh ${request.auth!.name}`,
          },
        },
      },
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
        sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
        rating: { select: { score: true, comment: true, createdAt: true } },
      },
    });

    const supports = await tx.user.findMany({
      where: { status: "ACTIVE", role: { code: "IT_SUPPORT" } },
      select: { id: true },
    });
    if (supports.length > 0) {
      await tx.notification.createMany({
        data: supports.map((s) => ({
          userId: s.id,
          ticketId: ticket.id,
          type: input.priority === "CRITICAL" ? "SLA_WARNING" : "TICKET_UPDATED",
          title: `Tiket Baru ${ticketNumber}`,
          message: `${request.auth!.name} membuat tiket: ${input.title}`,
        })),
      });
    }

    const heads = await tx.user.findMany({
      where: { status: "ACTIVE", role: { code: { in: ["HEAD_IT", "SUPERADMIN"] } } },
      select: { id: true },
    });
    if (heads.length > 0) {
      await tx.notification.createMany({
        data: heads.map((head) => ({
          userId: head.id,
          ticketId: ticket.id,
          type: "TICKET_UPDATED",
          title: `Tiket Baru ${ticketNumber}`,
          message: `${request.auth!.name} membuat tiket: ${input.title}`,
        })),
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: request.auth!.id,
        ticketId: ticket.id,
        action: "TICKET_CREATED",
        entity: "Ticket",
        entityId: ticket.id,
        ipAddress: request.ip,
      },
    });

    return ticket;
  });

  return response.status(201).json({ data: { ticket: formatPrismaTicket(created) } });
});

ticketRouter.get("/:id", requireAuth, async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const role = request.auth!.role.code;

  if (useInMemoryStore()) {
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (role === "EMPLOYEE" && ticket.requesterId !== request.auth!.id) {
      throw new AuthError("Anda tidak memiliki akses ke tiket ini", 403, "FORBIDDEN");
    }
    return response.json({ data: { ticket: presentTicket(ticket, role !== "EMPLOYEE") } });
  }

  const includeInternal = role !== "EMPLOYEE";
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
        where: includeInternal ? undefined : { type: "PUBLIC" },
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
  if (role === "EMPLOYEE" && ticket.requesterId !== request.auth!.id) {
    throw new AuthError("Anda tidak memiliki akses ke tiket ini", 403, "FORBIDDEN");
  }
  response.json({ data: { ticket: formatPrismaTicket(ticket) } });
});

ticketRouter.post("/:id/comments", requireAuth, async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = commentSchema.parse(request.body);

  if (useInMemoryStore()) {
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (ticket.requesterId !== request.auth!.id && request.auth!.role.code === "EMPLOYEE") {
      throw new AuthError("Anda tidak memiliki akses ke tiket ini", 403, "FORBIDDEN");
    }
    if (ticket.status === "CANCELLED") {
      throw new AuthError("Tiket yang dibatalkan tidak dapat dikomentari", 400, "INVALID_TICKET_STATUS");
    }
    const nowIso = new Date().toISOString();
    const comment = {
      id: crypto.randomUUID(),
      ticketId: id,
      authorId: request.auth!.id,
      body: input.body,
      type: "PUBLIC" as const,
      createdAt: nowIso,
    };
    store.comments.push(comment);
    ticket.updatedAt = nowIso;
    if (ticket.status === "PENDING") {
      ticket.status = "IN_PROGRESS";
    }
    store.histories.unshift({
      id: crypto.randomUUID(),
      ticketId: id,
      actorId: request.auth!.id,
      action: "COMMENTED",
      description: `${request.auth!.name} menambahkan komentar`,
      createdAt: nowIso,
    });
    if (ticket.assigneeId && ticket.assigneeId !== request.auth!.id) {
      pushNotification(
        ticket.assigneeId,
        "TICKET_COMMENT",
        `Balasan pada ${ticket.ticketNumber}`,
        `${request.auth!.name}: ${input.body.slice(0, 120)}`,
        id,
      );
    }
    return response.status(201).json({ data: { comment } });
  }

  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  if (ticket.requesterId !== request.auth!.id && request.auth!.role.code === "EMPLOYEE") {
    throw new AuthError("Anda tidak memiliki akses ke tiket ini", 403, "FORBIDDEN");
  }
  if (ticket.status === "CANCELLED") {
    throw new AuthError("Tiket yang dibatalkan tidak dapat dikomentari", 400, "INVALID_TICKET_STATUS");
  }

  const comment = await prisma.$transaction(async (tx) => {
    const createdComment = await tx.ticketComment.create({
      data: { ticketId: id, authorId: request.auth!.id, body: input.body, type: "PUBLIC" },
    });
    if (ticket.status === "PENDING") {
      await tx.ticket.update({ where: { id }, data: { status: "IN_PROGRESS" } });
    }
    await tx.ticketHistory.create({
      data: {
        ticketId: id,
        actorId: request.auth!.id,
        action: "COMMENTED",
        description: `${request.auth!.name} menambahkan komentar`,
      },
    });
    if (ticket.assigneeId && ticket.assigneeId !== request.auth!.id) {
      await tx.notification.create({
        data: {
          userId: ticket.assigneeId,
          ticketId: id,
          type: "TICKET_COMMENT",
          title: `Balasan pada ${ticket.ticketNumber}`,
          message: `${request.auth!.name}: ${input.body.slice(0, 120)}`,
        },
      });
    }
    return createdComment;
  });

  response.status(201).json({ data: { comment } });
});

ticketRouter.post("/:id/confirm-resolved", requireAuth, async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);

  if (useInMemoryStore()) {
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (ticket.requesterId !== request.auth!.id) {
      throw new AuthError("Hanya pelapor yang dapat mengonfirmasi penyelesaian", 403, "FORBIDDEN");
    }
    if (ticket.status === "CANCELLED") {
      throw new AuthError("Tiket yang dibatalkan tidak dapat dikonfirmasi selesai", 400, "INVALID_TICKET_STATUS");
    }
    const nowIso = new Date().toISOString();
    ticket.status = "CLOSED";
    ticket.resolvedAt = ticket.resolvedAt ?? nowIso;
    ticket.closedAt = nowIso;
    ticket.updatedAt = nowIso;
    store.histories.unshift({
      id: crypto.randomUUID(),
      ticketId: id,
      actorId: request.auth!.id,
      action: "CLOSED",
      description: "Pelapor mengonfirmasi masalah telah selesai",
      createdAt: nowIso,
    });
    recordAudit(request.auth!.id, "TICKET_CLOSED", "Ticket", id, id, request.ip);
    return response.json({ data: { ticket: presentTicket(ticket, false) } });
  }

  const existing = await prisma.ticket.findUnique({ where: { id } });
  if (!existing) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  if (existing.requesterId !== request.auth!.id) {
    throw new AuthError("Hanya pelapor yang dapat mengonfirmasi penyelesaian", 403, "FORBIDDEN");
  }
  if (existing.status === "CANCELLED") {
    throw new AuthError("Tiket yang dibatalkan tidak dapat dikonfirmasi selesai", 400, "INVALID_TICKET_STATUS");
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.update({
      where: { id },
      data: {
        status: "CLOSED",
        resolvedAt: existing.resolvedAt ?? now,
        closedAt: now,
      },
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
        sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
        rating: { select: { score: true, comment: true, createdAt: true } },
      },
    });
    await tx.ticketHistory.create({
      data: {
        ticketId: id,
        actorId: request.auth!.id,
        action: "CLOSED",
        description: "Pelapor mengonfirmasi masalah telah selesai",
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: request.auth!.id,
        ticketId: id,
        action: "TICKET_CLOSED",
        entity: "Ticket",
        entityId: id,
        ipAddress: request.ip,
      },
    });
    return ticket;
  });

  response.json({ data: { ticket: formatPrismaTicket(updated) } });
});

ticketRouter.post("/:id/reopen", requireAuth, async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);

  if (useInMemoryStore()) {
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (ticket.requesterId !== request.auth!.id) {
      throw new AuthError("Hanya pelapor yang dapat membuka kembali tiket", 403, "FORBIDDEN");
    }
    if (ticket.status === "CANCELLED") {
      throw new AuthError("Tiket yang dibatalkan tidak dapat dibuka kembali", 400, "INVALID_TICKET_STATUS");
    }
    const nowIso = new Date().toISOString();
    ticket.status = "OPEN";
    ticket.resolvedAt = null;
    ticket.closedAt = null;
    ticket.updatedAt = nowIso;
    store.histories.unshift({
      id: crypto.randomUUID(),
      ticketId: id,
      actorId: request.auth!.id,
      action: "REOPENED",
      description: "Pelapor membuka kembali tiket karena kendala masih berlanjut",
      createdAt: nowIso,
    });
    if (ticket.assigneeId) {
      pushNotification(
        ticket.assigneeId,
        "TICKET_UPDATED",
        `Tiket ${ticket.ticketNumber} Dibuka Kembali`,
        `${request.auth!.name} membuka kembali tiket.`,
        id,
      );
    }
    recordAudit(request.auth!.id, "TICKET_REOPENED", "Ticket", id, id, request.ip);
    return response.json({ data: { ticket: presentTicket(ticket, false) } });
  }

  const existing = await prisma.ticket.findUnique({ where: { id } });
  if (!existing) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  if (existing.requesterId !== request.auth!.id) {
    throw new AuthError("Hanya pelapor yang dapat membuka kembali tiket", 403, "FORBIDDEN");
  }
  if (existing.status === "CANCELLED") {
    throw new AuthError("Tiket yang dibatalkan tidak dapat dibuka kembali", 400, "INVALID_TICKET_STATUS");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.update({
      where: { id },
      data: { status: "OPEN", resolvedAt: null, closedAt: null },
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
        sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
        rating: { select: { score: true, comment: true, createdAt: true } },
      },
    });
    await tx.ticketHistory.create({
      data: {
        ticketId: id,
        actorId: request.auth!.id,
        action: "REOPENED",
        description: "Pelapor membuka kembali tiket karena kendala masih berlanjut",
      },
    });
    if (existing.assigneeId) {
      await tx.notification.create({
        data: {
          userId: existing.assigneeId,
          ticketId: id,
          type: "TICKET_UPDATED",
          title: `Tiket ${existing.ticketNumber} Dibuka Kembali`,
          message: `${request.auth!.name} membuka kembali tiket.`,
        },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: request.auth!.id,
        ticketId: id,
        action: "TICKET_REOPENED",
        entity: "Ticket",
        entityId: id,
        ipAddress: request.ip,
      },
    });
    return ticket;
  });

  response.json({ data: { ticket: formatPrismaTicket(updated) } });
});

ticketRouter.post("/:id/rating", requireAuth, async (request, response) => {
  const { id } = ticketIdParam.parse(request.params);
  const input = ratingSchema.parse(request.body);

  if (useInMemoryStore()) {
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (ticket.requesterId !== request.auth!.id) {
      throw new AuthError("Hanya pelapor yang dapat memberi penilaian", 403, "FORBIDDEN");
    }
    if (!["RESOLVED", "CLOSED"].includes(ticket.status)) {
      throw new AuthError("Penilaian hanya dapat diberikan setelah tiket selesai", 400, "TICKET_NOT_COMPLETED");
    }
    ticket.rating = { score: input.score, comment: input.comment ?? null, createdAt: new Date().toISOString() };
    recordAudit(request.auth!.id, "TICKET_RATED", "Ticket", id, id, request.ip);
    return response.status(201).json({ data: { rating: ticket.rating } });
  }

  const existing = await prisma.ticket.findUnique({ where: { id }, include: { rating: true } });
  if (!existing) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  if (existing.requesterId !== request.auth!.id) {
    throw new AuthError("Hanya pelapor yang dapat memberi penilaian", 403, "FORBIDDEN");
  }
  if (!["RESOLVED", "CLOSED"].includes(existing.status)) {
    throw new AuthError("Penilaian hanya dapat diberikan setelah tiket selesai", 400, "TICKET_NOT_COMPLETED");
  }

  const rating = await prisma.$transaction(async (tx) => {
    const saved = await tx.ticketRating.upsert({
      where: { ticketId: id },
      update: { score: input.score, comment: input.comment ?? null },
      create: { ticketId: id, userId: request.auth!.id, score: input.score, comment: input.comment ?? null },
    });
    await tx.auditLog.create({
      data: {
        actorId: request.auth!.id,
        ticketId: id,
        action: "TICKET_RATED",
        entity: "Ticket",
        entityId: id,
        ipAddress: request.ip,
      },
    });
    return saved;
  });

  response.status(201).json({
    data: { rating: { score: rating.score, comment: rating.comment, createdAt: rating.createdAt.toISOString() } },
  });
});
