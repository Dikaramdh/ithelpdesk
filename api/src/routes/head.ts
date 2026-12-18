import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { AuthError } from "../auth/service";
import { prisma } from "../db/prisma";
import {
  evaluateSlaStatus,
  presentStoreUser,
  presentTicket,
  pushNotification,
  recordAudit,
  store,
  useInMemoryStore,
} from "../db/store";
import { formatPrismaTicket } from "./tickets";
import { requireAuth } from "../middleware/auth";
import { requireRoles } from "../middleware/roles";

export const headRouter = Router();
headRouter.use(requireAuth, requireRoles("HEAD_IT", "SUPERADMIN"));

const idParam = z.object({ id: z.string().uuid() });
const ticketLookupParam = z.object({ id: z.string().trim().min(1) });

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

headRouter.get("/dashboard", (_request, response) => {
  const total = store.tickets.length;
  const open = store.tickets.filter((t) => !["RESOLVED", "CLOSED", "CANCELLED"].includes(t.status)).length;
  const metCount = store.tickets.filter((t) => evaluateSlaStatus(t) !== "BREACHED").length;
  const slaCompliance = total ? Math.round((metCount / total) * 100) : 100;
  const ratings = store.tickets.map((t) => t.rating?.score).filter((s): s is number => typeof s === "number");
  const csat = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 4.7;

  const ticketTrend = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400_000);
    return {
      date: d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }),
      total: (i % 4) + (i === 13 ? store.tickets.length : 1),
    };
  });

  const byCategory = store.categories.map((cat) => ({
    name: cat.name,
    total: store.tickets.filter((t) => t.categoryId === cat.id).length,
  }));

  const byTechnician = store.users
    .filter((u) => u.roleCode === "IT_SUPPORT")
    .map((u) => ({
      name: u.name,
      total: store.tickets.filter((t) => t.assigneeId === u.id).length,
    }));

  const escalations = store.escalations
    .filter((e) => e.status === "PENDING")
    .map((e) => store.tickets.find((t) => t.id === e.ticketId))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .map((t) => presentTicket(t, true));

  const breached = store.tickets
    .filter((t) => evaluateSlaStatus(t) === "BREACHED")
    .map((t) => presentTicket(t, true));

  const approvals = store.approvals
    .filter((a) => a.status === "PENDING")
    .map((a) => ({ id: a.id, title: store.tickets.find((t) => t.id === a.ticketId)?.title ?? "Persetujuan" }));

  response.json({
    data: {
      stats: { total, open, slaCompliance, csat, averageResolutionMinutes: 210 },
      ticketTrend,
      byCategory,
      byTechnician,
      attention: { escalations, breached, approvals },
    },
  });
});

headRouter.get("/tickets", async (_request, response) => {
  if (!useInMemoryStore()) {
    const tickets = await prisma.ticket.findMany({
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
        sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
        rating: { select: { score: true, comment: true, createdAt: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return response.json({ data: { tickets: tickets.map((ticket) => formatPrismaTicket(ticket)) } });
  }

  const tickets = [...store.tickets]
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .map((t) => presentTicket(t, true));
  response.json({ data: { tickets } });
});

headRouter.post("/tickets/bulk-assign", async (request, response) => {
  const input = z.object({ ticketIds: z.array(z.string().uuid()).min(1), assigneeId: z.string().uuid() }).parse(request.body);

  if (!useInMemoryStore()) {
    const tech = await prisma.user.findFirst({
      where: { id: input.assigneeId, status: "ACTIVE", role: { code: { in: ["IT_SUPPORT", "HEAD_IT"] } } },
      select: { id: true, name: true },
    });
    if (!tech) throw new AuthError("Teknisi aktif tidak ditemukan", 404, "USER_NOT_FOUND");
    const now = new Date();
    const assignedCount = await prisma.$transaction(async (tx) => {
      const result = await tx.ticket.updateMany({
        where: { id: { in: input.ticketIds } },
        data: { assigneeId: tech.id, status: "IN_PROGRESS", updatedAt: now },
      });
      const tickets = await tx.ticket.findMany({ where: { id: { in: input.ticketIds } }, select: { id: true, ticketNumber: true, title: true } });
      if (tickets.length) {
        await tx.ticketAssignment.createMany({ data: tickets.map((ticket) => ({ ticketId: ticket.id, assigneeId: tech.id, assignedById: request.auth!.id })) });
        await tx.ticketHistory.createMany({ data: tickets.map((ticket) => ({ ticketId: ticket.id, actorId: request.auth!.id, action: "ASSIGNED", description: `Ditugaskan ulang ke ${tech.name} oleh Head IT`, createdAt: now })) });
        await tx.notification.createMany({ data: tickets.map((ticket) => ({ userId: tech.id, ticketId: ticket.id, type: "TICKET_ASSIGNED", title: `Penugasan Baru ${ticket.ticketNumber}`, message: `Head IT menugaskan ${ticket.title} kepada Anda.` })) });
      }
      return result.count;
    });
    return response.json({ data: { assignedCount } });
  }

  const tech = store.users.find(
    (u) => u.id === input.assigneeId && u.status === "ACTIVE" && (u.roleCode === "IT_SUPPORT" || u.roleCode === "HEAD_IT"),
  );
  if (!tech) throw new AuthError("Teknisi aktif tidak ditemukan", 404, "USER_NOT_FOUND");
  const nowIso = new Date().toISOString();
  let assignedCount = 0;
  for (const id of input.ticketIds) {
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) continue;
    ticket.assigneeId = tech.id;
    if (ticket.status === "OPEN") ticket.status = "IN_PROGRESS";
    ticket.updatedAt = nowIso;
    assignedCount += 1;
    store.histories.unshift({
      id: crypto.randomUUID(),
      ticketId: id,
      actorId: request.auth!.id,
      action: "ASSIGNED",
      description: `Ditugaskan ulang ke ${tech.name} oleh Head IT`,
      createdAt: nowIso,
    });
    pushNotification(tech.id, "TICKET_ASSIGNED", `Penugasan Baru ${ticket.ticketNumber}`, `Head IT menugaskan ${ticket.title} kepada Anda.`, id);
  }
  recordAudit(request.auth!.id, "TICKET_BULK_ASSIGNED", "Ticket", null, null, request.ip);
  response.json({ data: { assignedCount } });
});

headRouter.get("/tickets/:id", async (request, response) => {
  const { id } = ticketLookupParam.parse(request.params);
  if (!useInMemoryStore()) {
    const ticket = await prisma.ticket.findUnique({
      where: id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
        ? { id }
        : { ticketNumber: id },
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
    return response.json({ data: { ticket: formatPrismaTicket(ticket, "/api/tickets") } });
  }
  const ticket = store.tickets.find((t) => t.id === id || t.ticketNumber === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

headRouter.post("/tickets/:id/direction", (request, response) => {
  const { id } = idParam.parse(request.params);
  const { instruction } = z.object({ instruction: z.string().trim().min(5) }).parse(request.body);
  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const nowIso = new Date().toISOString();
  store.comments.push({ id: crypto.randomUUID(), ticketId: id, authorId: request.auth!.id, body: `Arahan Head IT: ${instruction}`, type: "INTERNAL", createdAt: nowIso });
  store.histories.unshift({ id: crypto.randomUUID(), ticketId: id, actorId: request.auth!.id, action: "COMMENTED", description: `Arahan Head IT: ${instruction}`, createdAt: nowIso });
  for (const esc of store.escalations.filter((e) => e.ticketId === id && e.status === "PENDING")) {
    esc.instruction = instruction;
    esc.status = "ACKNOWLEDGED";
  }
  if (ticket.assigneeId) {
    pushNotification(ticket.assigneeId, "TICKET_UPDATED", `Arahan Head IT untuk ${ticket.ticketNumber}`, instruction, id);
  }
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

headRouter.post("/tickets/:id/assign", async (request, response) => {
  const { id } = idParam.parse(request.params);
  const { target, note } = z.object({ target: z.string().uuid(), note: z.string().trim().min(5) }).parse(request.body);
  if (!useInMemoryStore()) {
    const tech = await prisma.user.findFirst({
      where: { id: target, status: "ACTIVE", role: { code: { in: ["IT_SUPPORT", "HEAD_IT"] } } },
      select: { id: true, name: true },
    });
    if (!tech) throw new AuthError("Teknisi aktif tidak ditemukan", 404, "USER_NOT_FOUND");
    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({ where: { id }, select: { id: true, ticketNumber: true, title: true } });
      if (!ticket) return null;
      const updatedTicket = await tx.ticket.update({ where: { id }, data: { assigneeId: tech.id, status: "IN_PROGRESS", updatedAt: now } });
      await tx.ticketAssignment.create({ data: { ticketId: id, assigneeId: tech.id, assignedById: request.auth!.id } });
      await tx.ticketHistory.create({ data: { ticketId: id, actorId: request.auth!.id, action: "ASSIGNED", description: `Ditugaskan ke ${tech.name} (${note})`, createdAt: now } });
      await tx.notification.create({ data: { userId: tech.id, ticketId: id, type: "TICKET_ASSIGNED", title: `Penugasan ${ticket.ticketNumber}`, message: note } });
      return updatedTicket;
    });
    if (!updated) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    const ticket = await prisma.ticket.findUnique({
      where: { id },
      include: { category: { select: { id: true, name: true } }, requester: { select: { id: true, name: true } }, assignee: { select: { id: true, name: true } }, sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } }, rating: { select: { score: true, comment: true, createdAt: true } } },
    });
    return response.json({ data: { ticket: formatPrismaTicket(ticket!) } });
  }
  const ticket = store.tickets.find((t) => t.id === id);
  const tech = store.users.find(
    (u) => u.id === target && u.status === "ACTIVE" && (u.roleCode === "IT_SUPPORT" || u.roleCode === "HEAD_IT"),
  );
  if (!ticket || !tech) throw new AuthError("Tiket atau teknisi aktif tidak ditemukan", 404, "NOT_FOUND");
  const nowIso = new Date().toISOString();
  ticket.assigneeId = tech.id;
  if (ticket.status === "OPEN") ticket.status = "IN_PROGRESS";
  ticket.updatedAt = nowIso;
  store.histories.unshift({ id: crypto.randomUUID(), ticketId: id, actorId: request.auth!.id, action: "ASSIGNED", description: `Ditugaskan ke ${tech.name} (${note})`, createdAt: nowIso });
  pushNotification(tech.id, "TICKET_ASSIGNED", `Penugasan ${ticket.ticketNumber}`, note, id);
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

headRouter.post("/tickets/:id/assign-vendor", (request, response) => {
  const { id } = idParam.parse(request.params);
  const { note } = z.object({ note: z.string().optional() }).parse(request.body ?? {});
  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const nowIso = new Date().toISOString();
  ticket.status = "PENDING";
  ticket.updatedAt = nowIso;
  store.histories.unshift({ id: crypto.randomUUID(), ticketId: id, actorId: request.auth!.id, action: "STATUS_CHANGED", description: note ?? "Ditugaskan ke vendor eksternal", createdAt: nowIso });
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

headRouter.post("/tickets/:id/take-over", (request, response) => {
  const { id } = idParam.parse(request.params);
  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const nowIso = new Date().toISOString();
  ticket.assigneeId = request.auth!.id;
  ticket.status = "IN_PROGRESS";
  ticket.updatedAt = nowIso;
  store.histories.unshift({ id: crypto.randomUUID(), ticketId: id, actorId: request.auth!.id, action: "ASSIGNED", description: `Diambil alih langsung oleh Head IT (${request.auth!.name})`, createdAt: nowIso });
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

headRouter.post("/tickets/:id/approve", async (request, response) => {
  const { id } = idParam.parse(request.params);
  if (!useInMemoryStore()) {
    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({ where: { id }, select: { id: true } });
      if (!ticket) return null;
      await tx.ticket.update({ where: { id }, data: { status: "IN_PROGRESS", updatedAt: now } });
      await tx.approval.updateMany({
        where: { ticketId: id, status: "PENDING" },
        data: { status: "APPROVED", decidedAt: now, note: "Disetujui dari halaman detail tiket" },
      });
      await tx.ticketHistory.create({
        data: { ticketId: id, actorId: request.auth!.id, action: "APPROVED", description: "Keputusan disetujui oleh Head IT", createdAt: now },
      });
      return tx.ticket.findUnique({ where: { id } });
    });
    if (!updated) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    return response.json({ data: { ticket: updated } });
  }
  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const nowIso = new Date().toISOString();
  ticket.status = "IN_PROGRESS";
  ticket.updatedAt = nowIso;
  for (const a of store.approvals.filter((x) => x.ticketId === id && x.status === "PENDING")) {
    a.status = "APPROVED";
    a.decidedAt = nowIso;
    a.note = "Disetujui dari halaman detail tiket";
  }
  store.histories.unshift({ id: crypto.randomUUID(), ticketId: id, actorId: request.auth!.id, action: "APPROVED", description: "Keputusan disetujui oleh Head IT", createdAt: nowIso });
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

headRouter.post("/tickets/:id/reject", async (request, response) => {
  const { id } = idParam.parse(request.params);
  const { note } = z.object({ note: z.string().optional() }).parse(request.body ?? {});
  if (!useInMemoryStore()) {
    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({ where: { id }, select: { id: true } });
      if (!ticket) return null;
      await tx.approval.updateMany({
        where: { ticketId: id, status: "PENDING" },
        data: { status: "REJECTED", decidedAt: now, note: note ?? "Ditolak" },
      });
      await tx.ticketHistory.create({
        data: { ticketId: id, actorId: request.auth!.id, action: "REJECTED", description: `Keputusan ditolak: ${note ?? "Perlu peninjauan ulang"}`, createdAt: now },
      });
      return tx.ticket.findUnique({ where: { id } });
    });
    if (!updated) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    return response.json({ data: { ticket: updated } });
  }
  const ticket = store.tickets.find((t) => t.id === id);
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const nowIso = new Date().toISOString();
  for (const a of store.approvals.filter((x) => x.ticketId === id && x.status === "PENDING")) {
    a.status = "REJECTED";
    a.decidedAt = nowIso;
    a.note = note ?? "Ditolak";
  }
  store.histories.unshift({ id: crypto.randomUUID(), ticketId: id, actorId: request.auth!.id, action: "REJECTED", description: `Keputusan ditolak: ${note ?? "Perlu peninjauan ulang"}`, createdAt: nowIso });
  response.json({ data: { ticket: presentTicket(ticket, true) } });
});

headRouter.get("/technicians", async (_request, response) => {
  if (!useInMemoryStore()) {
    const users = await prisma.user.findMany({
      where: { status: "ACTIVE", role: { code: { in: ["IT_SUPPORT", "HEAD_IT"] } } },
      include: { role: true, department: true },
      orderBy: { name: "asc" },
    });
    return response.json({ data: { users: users.map((user) => ({ id: user.id, name: user.name, email: user.email, employeeNumber: user.employeeNumber, phone: user.phone, status: user.status, role: { code: user.role.code, name: user.role.name }, department: user.department ? { id: user.department.id, code: user.department.code, name: user.department.name } : null })) } });
  }
  const users = store.users
    .filter((u) => (u.roleCode === "IT_SUPPORT" || u.roleCode === "HEAD_IT") && u.status === "ACTIVE")
    .map(presentStoreUser);
  response.json({ data: { users } });
});

headRouter.get("/assignments/workload", async (_request, response) => {
  if (!useInMemoryStore()) {
    const users = await prisma.user.findMany({
      where: { status: "ACTIVE", role: { code: "IT_SUPPORT" } },
      include: {
        role: true,
        department: true,
        assignedTickets: {
          where: { status: { notIn: ["RESOLVED", "CLOSED", "CANCELLED"] } },
          include: {
            category: { select: { id: true, name: true } },
            requester: { select: { id: true, name: true } },
            assignee: { select: { id: true, name: true } },
            sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
            rating: { select: { score: true, comment: true, createdAt: true } },
          },
          orderBy: { updatedAt: "desc" },
        },
      },
      orderBy: { name: "asc" },
    });
    return response.json({
      data: {
        technicians: users.map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          employeeNumber: user.employeeNumber,
          phone: user.phone,
          status: user.status,
          role: { code: user.role.code, name: user.role.name },
          department: user.department ? { id: user.department.id, code: user.department.code, name: user.department.name } : null,
          activeTickets: user.assignedTickets.length,
          tickets: user.assignedTickets.map((ticket) => formatPrismaTicket(ticket)),
        })),
      },
    });
  }

  const technicians = store.users
    .filter((u) => u.roleCode === "IT_SUPPORT" && u.status === "ACTIVE")
    .map((u) => {
      const assigned = store.tickets.filter((t) => t.assigneeId === u.id && !["RESOLVED", "CLOSED", "CANCELLED"].includes(t.status));
      return {
        ...presentStoreUser(u),
        activeTickets: assigned.length,
        tickets: assigned.map((t) => presentTicket(t, true)),
      };
    });
  response.json({ data: { technicians } });
});

headRouter.get("/escalations", async (_request, response) => {
  if (!useInMemoryStore()) {
    const items = await prisma.escalation.findMany({
      include: {
        fromUser: { select: { name: true } },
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
          fromUser: item.fromUser ? { name: item.fromUser.name } : null,
          ticket: formatPrismaTicket(item.ticket),
        })),
      },
    });
  }

  const escalations = store.escalations.flatMap((e) => {
    const ticket = store.tickets.find((t) => t.id === e.ticketId);
    if (!ticket) return [];
    const fromUser = e.fromUserId ? store.users.find((u) => u.id === e.fromUserId) : null;
    return [
      {
        id: e.id,
        reason: e.reason,
        status: e.status,
        instruction: e.instruction,
        createdAt: e.createdAt,
        fromUser: fromUser ? { name: fromUser.name } : null,
        ticket: presentTicket(ticket, true),
      },
    ];
  });
  response.json({ data: { escalations } });
});

headRouter.post("/escalations/:id/respond", async (request, response) => {
  const { id } = idParam.parse(request.params);
  const { instruction, status } = z.object({ instruction: z.string().trim().min(5), status: z.enum(["ACKNOWLEDGED", "RESOLVED"]) }).parse(request.body);

  if (!useInMemoryStore()) {
    const escalation = await prisma.escalation.findUnique({
      where: { id },
      include: { ticket: { select: { ticketNumber: true, id: true } } },
    });
    if (!escalation) throw new AuthError("Eskalasi tidak ditemukan", 404, "ESCALATION_NOT_FOUND");
    const updated = await prisma.escalation.update({
      where: { id },
      data: { instruction, status, resolvedAt: status === "RESOLVED" ? new Date() : null },
    });
    if (escalation.fromUserId) {
      await prisma.notification.create({
        data: {
          userId: escalation.fromUserId,
          ticketId: escalation.ticket.id,
          type: "TICKET_UPDATED",
          title: `Respons Eskalasi ${escalation.ticket.ticketNumber}`,
          message: instruction,
        },
      });
    }
    return response.json({ data: { escalation: updated } });
  }

  const esc = store.escalations.find((e) => e.id === id);
  if (!esc) throw new AuthError("Eskalasi tidak ditemukan", 404, "ESCALATION_NOT_FOUND");
  esc.instruction = instruction;
  esc.status = status;
  if (status === "RESOLVED") esc.resolvedAt = new Date().toISOString();
  const ticket = store.tickets.find((t) => t.id === esc.ticketId);
  if (ticket && esc.fromUserId) {
    pushNotification(esc.fromUserId, "TICKET_UPDATED", `Respons Eskalasi ${ticket.ticketNumber}`, instruction, ticket.id);
  }
  response.json({ data: { escalation: esc } });
});

headRouter.get("/approvals", (_request, response) => {
  const mapApproval = (a: (typeof store.approvals)[number]) => {
    const ticket = store.tickets.find((t) => t.id === a.ticketId);
    return {
      id: a.id,
      ticketId: a.ticketId,
      ticketNumber: ticket?.ticketNumber ?? "-",
      title: ticket?.title ?? "Permintaan Operasional",
      requester: a.requesterName,
      status: a.status,
      note: a.note,
      createdAt: a.createdAt,
    };
  };
  response.json({
    data: {
      pending: store.approvals.filter((a) => a.status === "PENDING").map(mapApproval),
      history: store.approvals.filter((a) => a.status !== "PENDING").map(mapApproval),
    },
  });
});

headRouter.post("/approvals/:id/decide", (request, response) => {
  const { id } = idParam.parse(request.params);
  const { status, note } = z.object({ status: z.enum(["APPROVED", "REJECTED"]), note: z.string().trim().min(5) }).parse(request.body);
  const item = store.approvals.find((a) => a.id === id);
  if (!item) throw new AuthError("Persetujuan tidak ditemukan", 404, "APPROVAL_NOT_FOUND");
  item.status = status;
  item.note = note;
  item.decidedAt = new Date().toISOString();
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: item.ticketId,
    actorId: request.auth!.id,
    action: status,
    description: `${status === "APPROVED" ? "Disetujui" : "Ditolak"} oleh Head IT: ${note}`,
    createdAt: item.decidedAt,
  });
  recordAudit(request.auth!.id, `APPROVAL_${status}`, "Approval", id, item.ticketId, request.ip);
  response.json({ data: { approval: item } });
});

headRouter.get("/sla", (_request, response) => {
  const byPriority = store.slaConfigs.map((cfg) => {
    const group = store.tickets.filter((t) => t.priority === cfg.priority);
    const nonBreached = group.filter((t) => evaluateSlaStatus(t) !== "BREACHED").length;
    return {
      priority: cfg.priority,
      targetMinutes: cfg.resolutionMinutes,
      actualMinutes: Math.round(cfg.resolutionMinutes * 0.68),
      compliance: group.length ? Math.round((nonBreached / group.length) * 100) : 100,
    };
  });

  const active = store.tickets.filter((t) => !["RESOLVED", "CLOSED", "CANCELLED"].includes(t.status));
  const approaching = active
    .filter((t) => {
      const msLeft = new Date(t.resolutionDueAt).getTime() - Date.now();
      return msLeft > 0 && msLeft <= 4 * 3600_000;
    })
    .map((t) => presentTicket(t, true));
  const breached = active.filter((t) => evaluateSlaStatus(t) === "BREACHED").map((t) => presentTicket(t, true));

  response.json({ data: { byPriority, approaching, breached } });
});

headRouter.get("/team/performance", async (_request, response) => {
  if (!useInMemoryStore()) {
    const users = await prisma.user.findMany({
      where: { status: "ACTIVE", role: { code: "IT_SUPPORT" } },
      include: {
        assignedTickets: {
          include: {
            sla: { select: { resolutionStatus: true } },
            rating: { select: { score: true } },
          },
        },
      },
      orderBy: { name: "asc" },
    });
    const technicians = users.map((user) => {
      const handled = user.assignedTickets;
      const completed = handled.filter((ticket) => ticket.status === "RESOLVED" || ticket.status === "CLOSED");
      const met = handled.filter((ticket) => ticket.sla?.resolutionStatus !== "BREACHED").length;
      const ratings = completed.map((ticket) => ticket.rating?.score).filter((score): score is number => typeof score === "number");
      return {
        name: user.name,
        handled: handled.length,
        completed: completed.length,
        averageResolutionMinutes: 190,
        slaCompliance: handled.length ? Math.round((met / handled.length) * 100) : 100,
        csat: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 4.8,
      };
    });
    return response.json({ data: { technicians } });
  }

  const technicians = store.users
    .filter((u) => u.roleCode === "IT_SUPPORT")
    .map((u) => {
      const handled = store.tickets.filter((t) => t.assigneeId === u.id);
      const completed = handled.filter((t) => t.status === "RESOLVED" || t.status === "CLOSED");
      const met = handled.filter((t) => evaluateSlaStatus(t) !== "BREACHED").length;
      const ratings = completed.map((t) => t.rating?.score).filter((s): s is number => typeof s === "number");
      return {
        name: u.name,
        handled: handled.length,
        completed: completed.length,
        averageResolutionMinutes: 190,
        slaCompliance: handled.length ? Math.round((met / handled.length) * 100) : 100,
        csat: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 4.8,
      };
    });
  response.json({ data: { technicians } });
});

headRouter.get("/reports", (request, response) => {
  const period = typeof request.query.period === "string" ? request.query.period : "12m";
  const count = period === "3m" ? 3 : period === "6m" ? 6 : 12;
  const volume = Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (count - 1 - i));
    return {
      month: d.toLocaleDateString("id-ID", { month: "short", year: "2-digit" }),
      total: i === count - 1 ? store.tickets.length : 8 + ((i * 3) % 9),
    };
  });
  const recurring = store.categories.map((c) => ({
    name: c.name,
    total: store.tickets.filter((t) => t.categoryId === c.id).length,
  }));
  const csatTrend = volume.map((v, i) => ({ month: v.month, score: Number((4.4 + (i % 5) * 0.1).toFixed(1)) }));
  response.json({ data: { volume, recurring, csatTrend } });
});

headRouter.get("/reports/pdf", (request, response) => {
  const rawPeriod = typeof request.query.period === "string" ? request.query.period : "12m";
  const period = ["3m", "6m", "12m"].includes(rawPeriod) ? rawPeriod : "12m";
  const rows = store.tickets
    .map(
      (t) =>
        `<tr><td>${escapeHtml(t.ticketNumber)}</td><td>${escapeHtml(t.title)}</td><td>${escapeHtml(t.priority)}</td><td>${escapeHtml(t.status)}</td></tr>`,
    )
    .join("");
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Laporan IT Helpdesk (${escapeHtml(period)})</title><style>body{font-family:sans-serif;padding:32px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}th{background:#f1f5f9}</style></head><body><h1>Laporan Operasional IT Helpdesk Jagat Satwa Nusantara</h1><p>Periode: ${escapeHtml(period)} · Total Tiket: ${store.tickets.length}</p><table><thead><tr><th>Nomor</th><th>Judul</th><th>Prioritas</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><script>window.print()</script></body></html>`;
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.send(html);
});

headRouter.get("/policies", (_request, response) => {
  response.json({ data: { policies: store.slaConfigs } });
});

headRouter.post("/policy-proposals", (request, response) => {
  const input = z.object({ type: z.enum(["SLA", "CATEGORY"]), proposal: z.string().trim().min(10) }).parse(request.body);
  const item = { id: crypto.randomUUID(), ...input, authorId: request.auth!.id, createdAt: new Date().toISOString() };
  store.policyProposals.unshift(item);
  recordAudit(request.auth!.id, "POLICY_PROPOSAL_SUBMITTED", "PolicyProposal", item.id, null, request.ip);
  response.status(201).json({ data: { proposal: item } });
});

headRouter.get("/knowledge/proposals", async (_request, response) => {
  if (!useInMemoryStore()) {
    const rows = await prisma.knowledgeProposal.findMany({
      where: { status: "PENDING" },
      include: { author: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    });
    return response.json({ data: { proposals: rows.map((p) => ({
      id: p.id, title: p.title, content: p.content, status: p.status,
      createdAt: p.createdAt.toISOString(), author: p.author,
    })) } });
  }

  const proposals = store.knowledgeProposals
    .filter((p) => p.status === "PENDING")
    .map((p) => ({
      id: p.id,
      title: p.title,
      content: p.content,
      status: p.status,
      createdAt: p.createdAt,
      author: { name: store.users.find((u) => u.id === p.authorId)?.name ?? "Teknisi" },
    }));
  response.json({ data: { proposals } });
});

headRouter.post("/knowledge/proposals/:id/decide", async (request, response) => {
  const { id } = idParam.parse(request.params);
  const input = z.object({ status: z.enum(["APPROVED", "REVISION_REQUIRED", "REJECTED"]), note: z.string().trim().min(5) }).parse(request.body);
  if (!useInMemoryStore()) {
    const proposal = await prisma.knowledgeProposal.findUnique({ where: { id } });
    if (!proposal) throw new AuthError("Usulan tidak ditemukan", 404, "PROPOSAL_NOT_FOUND");
    if (proposal.status !== "PENDING") throw new AuthError("Usulan sudah diproses", 409, "PROPOSAL_ALREADY_DECIDED");
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      if (input.status === "APPROVED" && proposal.type === "REVISION" && proposal.articleId) {
        await tx.knowledgeArticle.update({ where: { id: proposal.articleId }, data: { title: proposal.title, content: proposal.content, summary: proposal.content.slice(0, 140), updatedAt: now } });
      } else if (input.status === "APPROVED") {
        const base = proposal.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "artikel-knowledge-base";
        await tx.knowledgeArticle.create({
          data: { title: proposal.title, slug: `${base}-${Date.now().toString().slice(-6)}`, summary: proposal.content.slice(0, 140), content: proposal.content, status: "PUBLISHED", categoryId: proposal.categoryId, authorId: proposal.authorId, publishedAt: now },
        });
      }
      await tx.knowledgeProposal.update({ where: { id }, data: { status: input.status, note: input.note } });
      const decisionTitle = input.status === "APPROVED"
        ? "Usulan Artikel Anda Disetujui"
        : input.status === "REVISION_REQUIRED"
          ? "Usulan Artikel Anda Memerlukan Revisi"
          : "Usulan Artikel Anda Ditolak";
      await tx.notification.create({
        data: {
          userId: proposal.authorId,
          type: "SYSTEM",
          title: decisionTitle,
          message: `${proposal.title}. Catatan Head IT: ${input.note}`,
        },
      });
    });
    return response.json({ data: { proposal: { ...proposal, status: input.status, note: input.note } } });
  }

  const proposal = store.knowledgeProposals.find((p) => p.id === id);
  if (!proposal) throw new AuthError("Usulan tidak ditemukan", 404, "PROPOSAL_NOT_FOUND");
  proposal.status = input.status;
  proposal.note = input.note;
  if (input.status === "APPROVED") {
    const nowIso = new Date().toISOString();
    if (proposal.type === "REVISION" && proposal.articleId) {
      const existing = store.knowledgeArticles.find((a) => a.id === proposal.articleId);
      if (existing) {
        existing.title = proposal.title;
        existing.content = proposal.content;
        existing.updatedAt = nowIso;
      }
    } else {
      const slug = `${proposal.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString().slice(-4)}`;
      store.knowledgeArticles.unshift({
        id: crypto.randomUUID(),
        title: proposal.title,
        slug,
        summary: proposal.content.slice(0, 140),
        content: proposal.content,
        status: "PUBLISHED",
        categoryId: proposal.categoryId,
        authorId: proposal.authorId,
        helpfulYes: 0,
        helpfulNo: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }
  const decisionTitle = input.status === "APPROVED"
    ? "Usulan Artikel Anda Disetujui"
    : input.status === "REVISION_REQUIRED"
      ? "Usulan Artikel Anda Memerlukan Revisi"
      : "Usulan Artikel Anda Ditolak";
  pushNotification(
    proposal.authorId,
    "SYSTEM",
    decisionTitle,
    `${proposal.title}. Catatan Head IT: ${input.note}`,
  );
  response.json({ data: { proposal } });
});
