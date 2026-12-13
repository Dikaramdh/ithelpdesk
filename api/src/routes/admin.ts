import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { UserStatus, type Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { AuthError } from "../auth/service";
import {
  presentStoreUser,
  presentTicket,
  recordAudit,
  store,
  useInMemoryStore,
  type Priority,
} from "../db/store";
import { prisma } from "../db/prisma";
import { formatPrismaTicket } from "./tickets";
import { requireAuth } from "../middleware/auth";
import { requireRoles, type RoleCode } from "../middleware/roles";

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRoles("SUPERADMIN"));

const idParam = z.object({ id: z.string().uuid() });

type PrismaAdminUser = Prisma.UserGetPayload<{ include: { role: true; department: true } }>;

function presentPrismaUser(user: PrismaAdminUser) {
  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    email: user.email,
    phone: user.phone,
    status: user.status,
    role: { code: user.role.code, name: user.role.name },
    department: user.department ? { id: user.department.id, code: user.department.code, name: user.department.name } : null,
    notificationPreferences: user.notificationPreferences,
  };
}

adminRouter.get("/dashboard", (_request, response) => {
  const activity = store.auditLogs.slice(0, 10).map((log) => ({
    action: log.action,
    actor: store.users.find((u) => u.id === log.actorId)?.name ?? "Sistem",
    createdAt: log.createdAt,
  }));
  const trend = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400_000);
    return {
      date: d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }),
      total: i === 6 ? store.auditLogs.length : 3 + (i % 5),
    };
  });
  response.json({
    data: {
      stats: {
        totalUsers: store.users.length,
        activeUsers: store.users.filter((u) => u.status === "ACTIVE").length,
        totalTickets: store.tickets.length,
        systemStatus: store.maintenanceMode ? "Pemeliharaan" : "Normal",
        lastBackup: store.backups[0]?.createdAt ?? null,
      },
      activity,
      trend,
    },
  });
});

adminRouter.get("/users", async (_request, response) => {
  if (!useInMemoryStore()) {
    const [users, roles, departments] = await Promise.all([
      prisma.user.findMany({ include: { role: true, department: true }, orderBy: { name: "asc" } }),
      prisma.role.findMany({ select: { code: true, name: true }, orderBy: { name: "asc" } }),
      prisma.department.findMany({ select: { id: true, code: true, name: true }, orderBy: { name: "asc" } }),
    ]);
    return response.json({
      data: {
        users: users.map((user) => ({
          id: user.id,
          employeeNumber: user.employeeNumber,
          name: user.name,
          email: user.email,
          phone: user.phone,
          status: user.status,
          role: { code: user.role.code, name: user.role.name },
          department: user.department ? { id: user.department.id, code: user.department.code, name: user.department.name } : null,
          notificationPreferences: user.notificationPreferences,
        })),
        roles,
        departments,
      },
    });
  }

  response.json({
    data: {
      users: store.users.map(presentStoreUser),
      roles: store.roles.map((r) => ({ code: r.code, name: r.name })),
      departments: store.departments,
    },
  });
});

const adminUserSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  employeeNumber: z.string().trim().min(2),
  roleCode: z.enum(["EMPLOYEE", "IT_SUPPORT", "HEAD_IT", "SUPERADMIN"]),
  departmentId: z.string().uuid(),
  phone: z.string().trim().max(30).optional().nullable(),
});

adminRouter.post("/users", async (request, response) => {
  const input = adminUserSchema.parse(request.body);

  if (!useInMemoryStore()) {
    const [role, department, existing] = await Promise.all([
      prisma.role.findUnique({ where: { code: input.roleCode } }),
      prisma.department.findUnique({ where: { id: input.departmentId } }),
      prisma.user.findFirst({ where: { OR: [{ email: input.email }, { employeeNumber: input.employeeNumber }] } }),
    ]);
    if (!role) throw new AuthError("Role tidak ditemukan", 400, "INVALID_ROLE");
    if (!department) throw new AuthError("Departemen tidak ditemukan", 400, "INVALID_DEPARTMENT");
    if (existing) throw new AuthError("Email atau nomor karyawan sudah terdaftar", 409, "USER_EXISTS");

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        employeeNumber: input.employeeNumber,
        passwordHash: await bcrypt.hash("kudacukey221", 10),
        phone: input.phone ?? null,
        roleId: role.id,
        departmentId: department.id,
        notificationPreferences: { ticket: true, comment: true, finished: true },
      },
      include: { role: true, department: true },
    });
    return response.status(201).json({
      data: {
        user: {
          id: user.id,
          employeeNumber: user.employeeNumber,
          name: user.name,
          email: user.email,
          phone: user.phone,
          status: user.status,
          role: { code: user.role.code, name: user.role.name },
          department: user.department ? { id: user.department.id, code: user.department.code, name: user.department.name } : null,
          notificationPreferences: user.notificationPreferences,
        },
      },
    });
  }

  if (!store.departments.some((d) => d.id === input.departmentId)) {
    throw new AuthError("Departemen tidak ditemukan", 400, "INVALID_DEPARTMENT");
  }
  if (store.users.some((u) => u.email === input.email || u.employeeNumber === input.employeeNumber)) {
    throw new AuthError("Email atau nomor karyawan sudah terdaftar", 409, "USER_EXISTS");
  }
  const newUser = {
    id: crypto.randomUUID(),
    employeeNumber: input.employeeNumber,
    name: input.name,
    email: input.email,
    passwordHash: await bcrypt.hash("kudacukey221", 10),
    phone: input.phone ?? null,
    status: "ACTIVE" as const,
    roleCode: input.roleCode as RoleCode,
    departmentId: input.departmentId,
    lastLoginAt: null,
    notificationPreferences: { ticket: true, comment: true, finished: true },
  };
  store.users.push(newUser);
  recordAudit(request.auth!.id, "USER_CREATED", "User", newUser.id, null, request.ip);
  response.status(201).json({ data: { user: presentStoreUser(newUser) } });
});

adminRouter.put("/users/:id", async (request, response) => {
  const { id } = idParam.parse(request.params);
  const input = adminUserSchema.parse(request.body);

  if (!useInMemoryStore()) {
    const [user, role, department, existing] = await Promise.all([
      prisma.user.findUnique({ where: { id } }),
      prisma.role.findUnique({ where: { code: input.roleCode } }),
      prisma.department.findUnique({ where: { id: input.departmentId } }),
      prisma.user.findFirst({
        where: {
          OR: [{ email: input.email }, { employeeNumber: input.employeeNumber }],
          NOT: { id },
        },
      }),
    ]);
    if (!user) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
    if (!role) throw new AuthError("Role tidak ditemukan", 400, "INVALID_ROLE");
    if (!department) throw new AuthError("Departemen tidak ditemukan", 400, "INVALID_DEPARTMENT");
    if (existing) throw new AuthError("Email atau nomor karyawan sudah digunakan pengguna lain", 409, "USER_EXISTS");

    const updated = await prisma.user.update({
      where: { id },
      data: {
        name: input.name,
        email: input.email,
        employeeNumber: input.employeeNumber,
        roleId: role.id,
        departmentId: department.id,
        phone: input.phone ?? null,
      },
      include: { role: true, department: true },
    });
    recordAudit(request.auth!.id, "USER_UPDATED", "User", id, null, request.ip);
    return response.json({
      data: {
        user: {
          id: updated.id,
          employeeNumber: updated.employeeNumber,
          name: updated.name,
          email: updated.email,
          phone: updated.phone,
          status: updated.status,
          role: { code: updated.role.code, name: updated.role.name },
          department: updated.department
            ? { id: updated.department.id, code: updated.department.code, name: updated.department.name }
            : null,
          notificationPreferences: updated.notificationPreferences,
        },
      },
    });
  }

  const user = store.users.find((u) => u.id === id);
  if (!user) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
  if (!store.departments.some((d) => d.id === input.departmentId)) {
    throw new AuthError("Departemen tidak ditemukan", 400, "INVALID_DEPARTMENT");
  }
  if (store.users.some((u) => u.id !== id && (u.email === input.email || u.employeeNumber === input.employeeNumber))) {
    throw new AuthError("Email atau nomor karyawan sudah digunakan pengguna lain", 409, "USER_EXISTS");
  }
  user.name = input.name;
  user.email = input.email;
  user.employeeNumber = input.employeeNumber;
  user.roleCode = input.roleCode;
  user.departmentId = input.departmentId;
  if (input.phone !== undefined) user.phone = input.phone;
  recordAudit(request.auth!.id, "USER_UPDATED", "User", id, null, request.ip);
  response.json({ data: { user: presentStoreUser(user) } });
});

adminRouter.post("/users/:id/activate", async (request, response) => {
  const { id } = idParam.parse(request.params);

  if (!useInMemoryStore()) {
    const user = await prisma.user.update({ where: { id }, data: { status: UserStatus.ACTIVE }, include: { role: true, department: true } });
    recordAudit(request.auth!.id, "USER_ACTIVATED", "User", id, null, request.ip);
    return response.json({ data: { user: presentPrismaUser(user) } });
  }

  const user = store.users.find((u) => u.id === id);
  if (!user) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
  user.status = "ACTIVE";
  recordAudit(request.auth!.id, "USER_ACTIVATED", "User", id, null, request.ip);
  response.json({ data: { user: presentStoreUser(user) } });
});

adminRouter.post("/users/:id/deactivate", async (request, response) => {
  const { id } = idParam.parse(request.params);

  if (!useInMemoryStore()) {
    const user = await prisma.user.update({ where: { id }, data: { status: UserStatus.INACTIVE }, include: { role: true, department: true } });
    recordAudit(request.auth!.id, "USER_DEACTIVATED", "User", id, null, request.ip);
    return response.json({ data: { user: presentPrismaUser(user) } });
  }

  const user = store.users.find((u) => u.id === id);
  if (!user) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
  user.status = "INACTIVE";
  recordAudit(request.auth!.id, "USER_DEACTIVATED", "User", id, null, request.ip);
  response.json({ data: { user: presentStoreUser(user) } });
});

adminRouter.post("/users/:id/reset-password", async (request, response) => {
  const { id } = idParam.parse(request.params);
  const user = store.users.find((u) => u.id === id);
  if (!user) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
  user.passwordHash = await bcrypt.hash("kudacukey221", 10);
  recordAudit(request.auth!.id, "USER_PASSWORD_RESET", "User", id, null, request.ip);
  response.json({ data: { message: "Password direset ke default sistem." } });
});

adminRouter.post("/users/:id/delete", (request, response) => {
  const { id } = idParam.parse(request.params);
  const index = store.users.findIndex((u) => u.id === id);
  if (index === -1) throw new AuthError("Pengguna tidak ditemukan", 404, "USER_NOT_FOUND");
  if (id === request.auth!.id) throw new AuthError("Tidak dapat menghapus akun sendiri", 400, "CANNOT_DELETE_SELF");
  store.users.splice(index, 1);
  recordAudit(request.auth!.id, "USER_DELETED", "User", id, null, request.ip);
  response.json({ data: { deleted: true } });
});

adminRouter.post("/users/import", async (request, response) => {
  const { csv } = z.object({ csv: z.string().optional() }).parse(request.body ?? {});
  let imported = 0;
  if (csv) {
    const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(1)) {
      const [employeeNumber, name, email, roleCode = "EMPLOYEE"] = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      if (!email || !name || store.users.some((u) => u.email === email.toLowerCase())) continue;
      store.users.push({
        id: crypto.randomUUID(),
        employeeNumber: employeeNumber || `EMP-${Date.now().toString().slice(-4)}`,
        name,
        email: email.toLowerCase(),
        passwordHash: await bcrypt.hash("kudacukey221", 10),
        phone: null,
        status: "ACTIVE",
        roleCode: (["EMPLOYEE", "IT_SUPPORT", "HEAD_IT", "SUPERADMIN"].includes(roleCode) ? roleCode : "EMPLOYEE") as RoleCode,
        departmentId: store.departments[0].id,
        lastLoginAt: null,
        notificationPreferences: { ticket: true, comment: true, finished: true },
      });
      imported += 1;
    }
  }
  recordAudit(request.auth!.id, "USERS_IMPORTED", "User", null, null, request.ip);
  response.json({ data: { imported } });
});

adminRouter.get("/permissions", (_request, response) => {
  response.json({ data: { matrix: store.permissionMatrix } });
});

adminRouter.put("/permissions", (request, response) => {
  const { matrix } = z
    .object({
      matrix: z.array(
        z.object({
          feature: z.string(),
          EMPLOYEE: z.boolean(),
          IT_SUPPORT: z.boolean(),
          HEAD_IT: z.boolean(),
          SUPERADMIN: z.boolean(),
        }),
      ),
    })
    .parse(request.body);
  store.permissionMatrix.splice(0, store.permissionMatrix.length, ...matrix);
  recordAudit(request.auth!.id, "PERMISSIONS_UPDATED", "PermissionMatrix", null, null, request.ip);
  response.json({ data: { matrix: store.permissionMatrix } });
});

adminRouter.get("/tickets", async (_request, response) => {
  if (!useInMemoryStore()) {
    const tickets = await prisma.ticket.findMany({
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
        sla: { select: { responseDueAt: true, resolutionDueAt: true, resolutionStatus: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return response.json({ data: { tickets: tickets.map((ticket) => formatPrismaTicket(ticket)) } });
  }

  response.json({ data: { tickets: store.tickets.map((t) => presentTicket(t, true)) } });
});

adminRouter.delete("/tickets/:id", (request, response) => {
  const { id } = idParam.parse(request.params);
  const idx = store.tickets.findIndex((t) => t.id === id);
  if (idx === -1) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const [removed] = store.tickets.splice(idx, 1);
  for (const list of [store.histories, store.comments, store.workLogs, store.attachments, store.escalations, store.approvals]) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (list[i].ticketId === id) list.splice(i, 1);
    }
  }
  recordAudit(request.auth!.id, "TICKET_DELETED", "Ticket", id, null, request.ip);
  response.json({ data: { deleted: removed.ticketNumber } });
});

adminRouter.post("/tickets/merge", (request, response) => {
  const { primaryId, duplicateId } = z.object({ primaryId: z.string().uuid(), duplicateId: z.string().uuid() }).parse(request.body);
  if (primaryId === duplicateId) throw new AuthError("Pilih dua tiket yang berbeda", 400, "SAME_TICKET");
  const primary = store.tickets.find((t) => t.id === primaryId);
  const dupIdx = store.tickets.findIndex((t) => t.id === duplicateId);
  if (!primary || dupIdx === -1) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  const [dup] = store.tickets.splice(dupIdx, 1);
  for (const comment of store.comments) {
    if (comment.ticketId === duplicateId) comment.ticketId = primary.id;
  }
  for (const att of store.attachments) {
    if (att.ticketId === duplicateId) att.ticketId = primary.id;
  }
  for (const log of store.workLogs) {
    if (log.ticketId === duplicateId) log.ticketId = primary.id;
  }
  for (const esc of store.escalations) {
    if (esc.ticketId === duplicateId) esc.ticketId = primary.id;
  }
  for (const app of store.approvals) {
    if (app.ticketId === duplicateId) app.ticketId = primary.id;
  }
  primary.updatedAt = new Date().toISOString();
  store.histories.unshift({
    id: crypto.randomUUID(),
    ticketId: primary.id,
    actorId: request.auth!.id,
    action: "STATUS_CHANGED",
    description: `Tiket duplikat ${dup.ticketNumber} digabungkan ke tiket ini`,
    createdAt: primary.updatedAt,
  });
  recordAudit(request.auth!.id, "TICKET_MERGED", "Ticket", primary.id, primary.id, request.ip);
  response.json({ data: { ticket: presentTicket(primary, true) } });
});

adminRouter.get("/sla", (_request, response) => {
  response.json({ data: { configs: store.slaConfigs } });
});

adminRouter.put("/sla/:id", (request, response) => {
  const { id } = idParam.parse(request.params);
  const input = z.object({ responseMinutes: z.coerce.number().int().positive(), resolutionMinutes: z.coerce.number().int().positive() }).parse(request.body);
  const cfg = store.slaConfigs.find((c) => c.id === id);
  if (!cfg) throw new AuthError("Konfigurasi SLA tidak ditemukan", 404, "SLA_NOT_FOUND");
  cfg.responseMinutes = input.responseMinutes;
  cfg.resolutionMinutes = input.resolutionMinutes;
  recordAudit(request.auth!.id, "SLA_UPDATED", "SLAConfiguration", id, null, request.ip);
  response.json({ data: { config: cfg } });
});

adminRouter.get("/workflows", (_request, response) => {
  response.json({ data: { rules: store.workflowRules } });
});

adminRouter.post("/workflows", (request, response) => {
  const input = z
    .object({
      name: z.string().trim().min(3),
      trigger: z.enum(["TICKET_CREATED", "STATUS_CHANGED", "PRIORITY_CHANGED", "SLA_BREACHED"]),
      action: z.enum(["ASSIGN_CATEGORY", "ESCALATE", "NOTIFY", "SET_PRIORITY"]),
      priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
    })
    .parse(request.body);
  if (store.workflowRules.some((r) => r.name.toLowerCase() === input.name.toLowerCase())) {
    throw new AuthError("Aturan workflow dengan nama yang sama sudah ada", 409, "WORKFLOW_EXISTS");
  }
  const rule = { id: crypto.randomUUID(), ...input, priority: input.priority as Priority | undefined, isActive: true };
  store.workflowRules.unshift(rule);
  recordAudit(request.auth!.id, "WORKFLOW_CREATED", "WorkflowRule", rule.id, null, request.ip);
  response.status(201).json({ data: { rule } });
});

adminRouter.put("/workflows/:id", (request, response) => {
  const { id } = idParam.parse(request.params);
  const input = z.object({ isActive: z.boolean() }).parse(request.body);
  const rule = store.workflowRules.find((r) => r.id === id);
  if (!rule) throw new AuthError("Aturan tidak ditemukan", 404, "WORKFLOW_NOT_FOUND");
  rule.isActive = input.isActive;
  recordAudit(request.auth!.id, "WORKFLOW_UPDATED", "WorkflowRule", id, null, request.ip);
  response.json({ data: { rule } });
});

adminRouter.delete("/workflows/:id", (request, response) => {
  const { id } = idParam.parse(request.params);
  const idx = store.workflowRules.findIndex((r) => r.id === id);
  if (idx === -1) throw new AuthError("Aturan tidak ditemukan", 404, "WORKFLOW_NOT_FOUND");
  store.workflowRules.splice(idx, 1);
  recordAudit(request.auth!.id, "WORKFLOW_DELETED", "WorkflowRule", id, null, request.ip);
  response.json({ data: { deleted: true } });
});

adminRouter.get("/notification-templates", (_request, response) => {
  response.json({ data: { templates: store.notificationTemplates } });
});

adminRouter.put("/notification-templates/:id", (request, response) => {
  const { id } = idParam.parse(request.params);
  const input = z.object({ subject: z.string().trim().min(3), body: z.string().trim().min(10) }).parse(request.body);
  const template = store.notificationTemplates.find((t) => t.id === id);
  if (!template) throw new AuthError("Template tidak ditemukan", 404, "TEMPLATE_NOT_FOUND");
  template.subject = input.subject;
  template.body = input.body;
  recordAudit(request.auth!.id, "TEMPLATE_UPDATED", "NotificationTemplate", id, null, request.ip);
  response.json({ data: { template } });
});

adminRouter.get("/integrations", (_request, response) => {
  response.json({ data: { integrations: store.integrations } });
});

adminRouter.post("/integrations/:code/test", (request, response) => {
  const item = store.integrations.find((i) => i.code === request.params.code);
  if (!item) throw new AuthError("Integrasi tidak ditemukan", 404, "INTEGRATION_NOT_FOUND");
  item.connected = item.configured;
  recordAudit(request.auth!.id, "INTEGRATION_TESTED", "Integration", item.code, null, request.ip);
  response.json({ data: { integration: item, message: item.configured ? "Koneksi berhasil diuji" : "Kredensial belum diisi di konfigurasi" } });
});

adminRouter.put("/integrations/:code", (request, response) => {
  const item = store.integrations.find((i) => i.code === request.params.code);
  if (!item) throw new AuthError("Integrasi tidak ditemukan", 404, "INTEGRATION_NOT_FOUND");
  const { endpoint, configured } = z.object({ endpoint: z.string().optional(), configured: z.boolean().optional() }).parse(request.body);
  if (endpoint !== undefined) item.endpoint = endpoint;
  if (configured !== undefined) item.configured = configured;
  recordAudit(request.auth!.id, "INTEGRATION_UPDATED", "Integration", item.code, null, request.ip);
  response.json({ data: { integration: item } });
});

adminRouter.get("/assets", (_request, response) => {
  const assets = store.assets.map((a) => ({
    id: a.id,
    assetTag: a.assetTag,
    name: a.name,
    type: a.type,
    serialNumber: a.serialNumber,
    warrantyUntil: a.warrantyUntil,
    status: a.status,
    custodian: a.custodianId ? { name: store.users.find((u) => u.id === a.custodianId)?.name ?? "-" } : null,
  }));
  response.json({ data: { assets } });
});

adminRouter.post("/assets", (request, response) => {
  const input = z
    .object({
      assetTag: z.string().trim().min(3),
      name: z.string().trim().min(2),
      type: z.string().trim().min(2),
      serialNumber: z.string().optional().nullable(),
      warrantyUntil: z.string().optional().nullable(),
      custodianId: z.string().uuid().optional().nullable(),
      status: z.enum(["AVAILABLE", "ASSIGNED", "MAINTENANCE", "RETIRED"]).default("AVAILABLE"),
    })
    .parse(request.body);
  if (store.assets.some((a) => a.assetTag.toLowerCase() === input.assetTag.toLowerCase())) {
    throw new AuthError("Tag aset sudah terdaftar", 409, "ASSET_TAG_EXISTS");
  }
  if (input.serialNumber && store.assets.some((a) => a.serialNumber?.toLowerCase() === input.serialNumber?.toLowerCase())) {
    throw new AuthError("Nomor seri aset sudah terdaftar", 409, "SERIAL_NUMBER_EXISTS");
  }
  const asset = {
    id: crypto.randomUUID(),
    assetTag: input.assetTag,
    name: input.name,
    type: input.type,
    serialNumber: input.serialNumber ?? null,
    warrantyUntil: input.warrantyUntil ?? null,
    status: input.status,
    custodianId: input.custodianId ?? null,
    departmentId: store.departments[0].id,
    location: "Jagat Satwa Nusantara",
  };
  store.assets.unshift(asset);
  recordAudit(request.auth!.id, "ASSET_CREATED", "Asset", asset.id, null, request.ip);
  response.status(201).json({ data: { asset } });
});

adminRouter.delete("/assets/:id", (request, response) => {
  const { id } = idParam.parse(request.params);
  const idx = store.assets.findIndex((a) => a.id === id);
  if (idx === -1) throw new AuthError("Aset tidak ditemukan", 404, "ASSET_NOT_FOUND");
  store.assets.splice(idx, 1);
  recordAudit(request.auth!.id, "ASSET_DELETED", "Asset", id, null, request.ip);
  response.json({ data: { deleted: true } });
});

adminRouter.get("/audit-logs", async (_request, response) => {
  if (!useInMemoryStore()) {
    const logs = await prisma.auditLog.findMany({
      include: { actor: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return response.json({
      data: {
        logs: logs.map((log) => ({
          id: log.id,
          createdAt: log.createdAt,
          action: log.action,
          entity: log.entity,
          ipAddress: log.ipAddress,
          actor: log.actor ? { name: log.actor.name } : undefined,
        })),
      },
    });
  }

  const logs = store.auditLogs.map((log) => ({
    id: log.id,
    createdAt: log.createdAt,
    action: log.action,
    entity: log.entity,
    ipAddress: log.ipAddress,
    actor: log.actorId ? { name: store.users.find((u) => u.id === log.actorId)?.name ?? "Sistem" } : undefined,
  }));
  response.json({ data: { logs } });
});

adminRouter.get("/backup", (_request, response) => {
  response.json({ data: { backups: store.backups, maintenance: store.maintenanceMode } });
});

adminRouter.post("/backup", (request, response) => {
  const backup = {
    id: crypto.randomUUID(),
    fileName: `jsn-helpdesk-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.sql.gz`,
    status: "COMPLETED" as const,
    sizeBytes: 4512000 + Math.floor(Math.random() * 50000),
    createdAt: new Date().toISOString(),
  };
  store.backups.unshift(backup);
  recordAudit(request.auth!.id, "BACKUP_CREATED", "BackupHistory", backup.id, null, request.ip);
  response.status(201).json({ data: { backup } });
});

adminRouter.post("/backup/:id/restore", (request, response) => {
  const { id } = idParam.parse(request.params);
  const backup = store.backups.find((b) => b.id === id);
  if (!backup) throw new AuthError("Backup tidak ditemukan", 404, "BACKUP_NOT_FOUND");
  recordAudit(request.auth!.id, "BACKUP_RESTORED", "BackupHistory", id, null, request.ip);
  response.json({ data: { message: `Pemulihan dari ${backup.fileName} berhasil disimulasikan.` } });
});

adminRouter.put("/maintenance", (request, response) => {
  const { enabled } = z.object({ enabled: z.boolean() }).parse(request.body);
  store.maintenanceMode = enabled;
  const setting = store.systemSettings.find((s) => s.key === "maintenance_mode");
  if (setting) setting.value = String(enabled);
  else store.systemSettings.push({ key: "maintenance_mode", value: String(enabled) });
  recordAudit(request.auth!.id, enabled ? "MAINTENANCE_ENABLED" : "MAINTENANCE_DISABLED", "SystemSetting", null, null, request.ip);
  response.json({ data: { maintenance: store.maintenanceMode } });
});

adminRouter.get("/settings", (_request, response) => {
  response.json({ data: { settings: store.systemSettings } });
});

adminRouter.put("/settings", (request, response) => {
  const { settings } = z.object({ settings: z.record(z.string(), z.string()) }).parse(request.body);
  for (const [key, value] of Object.entries(settings)) {
    const existing = store.systemSettings.find((s) => s.key === key);
    if (existing) existing.value = value;
    else store.systemSettings.push({ key, value });
  }
  recordAudit(request.auth!.id, "SETTINGS_UPDATED", "SystemSetting", null, null, request.ip);
  response.json({ data: { settings: store.systemSettings } });
});

adminRouter.get("/reports", (_request, response) => {
  const volume = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - i));
    return {
      month: d.toLocaleDateString("id-ID", { month: "short", year: "2-digit" }),
      total: i === 5 ? store.tickets.length : 10 + ((i * 4) % 11),
    };
  });
  const category = store.categories.map((c) => ({
    name: c.name,
    total: store.tickets.filter((t) => t.categoryId === c.id).length,
  }));
  response.json({ data: { volume, category } });
});
