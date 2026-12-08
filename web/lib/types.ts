export type User = {
  id: string;
  name: string;
  email: string;
  employeeNumber: string;
  phone?: string | null;
  status: string;
  role: { code: string; name: string };
  department: { code: string; name: string } | null;
};

export type Ticket = {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  category: { id: string; name: string };
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "IN_PROGRESS" | "PENDING" | "RESOLVED" | "CLOSED" | "CANCELLED";
  requester?: { id: string; name: string };
  assignee?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  sla?: { resolutionDueAt: string; resolutionStatus: string } | null;
  attachments?: Attachment[];
  histories?: TicketHistory[];
  comments?: Comment[];
};

export type Attachment = { id: string; fileName: string; mimeType: string; sizeBytes: number; url?: string };
export type TicketHistory = { id: string; action: string; description?: string; createdAt: string; actor?: { name: string } | null };
export type Comment = { id: string; body: string; type: string; createdAt: string; author?: { name: string } | null };
export type Category = { id: string; code: string; name: string };
export type Article = { id: string; title: string; slug: string; content: string; summary?: string; category: { id: string; name: string }; updatedAt: string };
export type Notification = { id: string; title: string; message: string; type: string; readAt?: string | null; createdAt: string; ticketId?: string | null };
export type WorkloadPoint = { date: string; completed: number; minutes: number };
export type Escalation = { id: string; reason: string; status: string; direction?: string; instruction?: string; createdAt: string; ticket: Ticket };
export type Asset = { id: string; assetTag: string; name: string; type: string; serialNumber?: string | null; warrantyUntil?: string | null; status: string; custodian?: { name: string } | null };

export const statusLabels: Record<Ticket["status"], string> = { OPEN: "Terbuka", IN_PROGRESS: "Diproses", PENDING: "Menunggu", RESOLVED: "Selesai", CLOSED: "Ditutup", CANCELLED: "Dibatalkan" };
export const priorityLabels: Record<Ticket["priority"], string> = { LOW: "Rendah", MEDIUM: "Sedang", HIGH: "Tinggi", CRITICAL: "Kritis" };
