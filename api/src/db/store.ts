import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { RoleCode } from "../middleware/roles";

export type Priority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type TicketStatus = "OPEN" | "IN_PROGRESS" | "PENDING" | "RESOLVED" | "CLOSED" | "CANCELLED";

export interface StoreDepartment {
  id: string;
  code: string;
  name: string;
}

export interface StoreRole {
  id: string;
  code: RoleCode;
  name: string;
}

export interface StoreUser {
  id: string;
  employeeNumber: string;
  name: string;
  email: string;
  passwordHash: string;
  phone: string | null;
  status: "ACTIVE" | "INACTIVE";
  roleCode: RoleCode;
  departmentId: string | null;
  lastLoginAt: string | null;
  notificationPreferences: { ticket: boolean; comment: boolean; finished: boolean };
}

export interface StoreRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface StorePasswordResetToken {
  token: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface StoreCategory {
  id: string;
  code: string;
  name: string;
}

export interface StoreSlaConfig {
  id: string;
  name: string;
  priority: Priority;
  responseMinutes: number;
  resolutionMinutes: number;
  isActive: boolean;
}

export interface StoreAttachment {
  id: string;
  ticketId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  storageKey: string;
  cloudinaryResourceType?: string;
  cloudinaryFormat?: string;
  inlineContentBase64?: string;
  createdAt: string;
}

export interface StoreHistory {
  id: string;
  ticketId: string;
  actorId: string | null;
  action: string;
  description: string;
  createdAt: string;
}

export interface StoreComment {
  id: string;
  ticketId: string;
  authorId: string | null;
  body: string;
  type: "PUBLIC" | "INTERNAL";
  createdAt: string;
}

export interface StoreWorkLog {
  id: string;
  ticketId: string;
  userId: string;
  minutes: number;
  description: string;
  createdAt: string;
}

export interface StoreTicket {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: Priority;
  requesterId: string;
  assigneeId: string | null;
  departmentId: string | null;
  categoryId: string;
  slaConfigId: string;
  responseDueAt: string;
  resolutionDueAt: string;
  firstRespondedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  rating: { score: number; comment: string | null; createdAt: string } | null;
}

export interface StoreEscalation {
  id: string;
  ticketId: string;
  fromUserId: string | null;
  toUserId: string | null;
  reason: string;
  instruction: string | null;
  status: "PENDING" | "ACKNOWLEDGED" | "RESOLVED";
  createdAt: string;
  resolvedAt: string | null;
}

export interface StoreApproval {
  id: string;
  ticketId: string;
  approverId: string;
  requesterName: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  note: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface StoreKnowledgeCategory {
  id: string;
  name: string;
  description: string;
}

export interface StoreKnowledgeArticle {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  categoryId: string;
  authorId: string;
  helpfulYes: number;
  helpfulNo: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoreKnowledgeProposal {
  id: string;
  type: "NEW" | "REVISION";
  articleId?: string;
  title: string;
  content: string;
  categoryId: string;
  reason?: string;
  authorId: string;
  status: "PENDING" | "APPROVED" | "REVISION_REQUIRED" | "REJECTED";
  note: string | null;
  createdAt: string;
}

export interface StoreNotification {
  id: string;
  userId: string;
  ticketId: string | null;
  type: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface StoreAsset {
  id: string;
  assetTag: string;
  name: string;
  type: string;
  serialNumber: string | null;
  status: "AVAILABLE" | "ASSIGNED" | "MAINTENANCE" | "RETIRED";
  custodianId: string | null;
  departmentId: string | null;
  location: string | null;
  warrantyUntil: string | null;
}

export interface StoreAuditLog {
  id: string;
  actorId: string | null;
  ticketId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface StoreWorkflowRule {
  id: string;
  name: string;
  trigger: "TICKET_CREATED" | "STATUS_CHANGED" | "PRIORITY_CHANGED" | "SLA_BREACHED";
  action: "ASSIGN_CATEGORY" | "ESCALATE" | "NOTIFY" | "SET_PRIORITY";
  priority?: Priority;
  isActive: boolean;
}

export interface StoreNotificationTemplate {
  id: string;
  code: string;
  name: string;
  subject: string;
  body: string;
  isActive: boolean;
}

export interface StoreIntegration {
  code: string;
  name: string;
  configured: boolean;
  connected: boolean;
  endpoint?: string;
}

export interface StoreBackup {
  id: string;
  fileName: string;
  status: "COMPLETED" | "FAILED";
  sizeBytes: number;
  createdAt: string;
}

export interface PermissionMatrixRow {
  feature: string;
  EMPLOYEE: boolean;
  IT_SUPPORT: boolean;
  HEAD_IT: boolean;
  SUPERADMIN: boolean;
}

const seedPasswordHash = bcrypt.hashSync("kudacukey221", 10);
const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
const hoursFromNow = (h: number) => new Date(now + h * 3600_000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86400_000).toISOString();

const departments: StoreDepartment[] = [
  { id: "11111111-1111-4111-8111-111111111101", code: "DAT", name: "Dunia Air Tawar" },
  { id: "11111111-1111-4111-8111-111111111102", code: "MSI", name: "Museum Serangga" },
  { id: "11111111-1111-4111-8111-111111111103", code: "MSK", name: "Museum Komodo" },
  { id: "11111111-1111-4111-8111-111111111104", code: "TB", name: "Taman Burung" },
  { id: "11111111-1111-4111-8111-111111111105", code: "FH", name: "Farm House" },
];

const roles: StoreRole[] = [
  { id: "22222222-2222-4222-8222-222222222201", code: "EMPLOYEE", name: "Karyawan" },
  { id: "22222222-2222-4222-8222-222222222202", code: "IT_SUPPORT", name: "IT Support" },
  { id: "22222222-2222-4222-8222-222222222203", code: "HEAD_IT", name: "Head IT" },
  { id: "22222222-2222-4222-8222-222222222204", code: "SUPERADMIN", name: "Superadmin" },
];

const users: StoreUser[] = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    employeeNumber: "EMP-0001",
    name: "Budi Santoso",
    email: "budi.santoso@jagatsatwa.id",
    passwordHash: seedPasswordHash,
    phone: "+62 812-8800-1001",
    status: "ACTIVE",
    roleCode: "EMPLOYEE",
    departmentId: departments[0].id,
    lastLoginAt: hoursAgo(2),
    notificationPreferences: { ticket: true, comment: true, finished: true },
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    employeeNumber: "EMP-0002",
    name: "Siti Rahma",
    email: "siti.rahma@jagatsatwa.id",
    passwordHash: seedPasswordHash,
    phone: "+62 812-8800-1002",
    status: "ACTIVE",
    roleCode: "EMPLOYEE",
    departmentId: departments[1].id,
    lastLoginAt: hoursAgo(6),
    notificationPreferences: { ticket: true, comment: true, finished: true },
  },
  {
    id: "33333333-3333-4333-8333-333333333303",
    employeeNumber: "EMP-0003",
    name: "Andi Pratama",
    email: "andi.pratama@jagatsatwa.id",
    passwordHash: seedPasswordHash,
    phone: "+62 812-8800-1003",
    status: "ACTIVE",
    roleCode: "EMPLOYEE",
    departmentId: departments[2].id,
    lastLoginAt: daysAgo(1),
    notificationPreferences: { ticket: true, comment: true, finished: false },
  },
  {
    id: "33333333-3333-4333-8333-333333333304",
    employeeNumber: "ITS-0001",
    name: "Rina Kurnia",
    email: "rina.kurnia@jagatsatwa.id",
    passwordHash: seedPasswordHash,
    phone: "+62 813-7700-2001",
    status: "ACTIVE",
    roleCode: "IT_SUPPORT",
    departmentId: departments[0].id,
    lastLoginAt: hoursAgo(1),
    notificationPreferences: { ticket: true, comment: true, finished: true },
  },
  {
    id: "33333333-3333-4333-8333-333333333305",
    employeeNumber: "ITS-0002",
    name: "Dewa Wijaya",
    email: "dewa.wijaya@jagatsatwa.id",
    passwordHash: seedPasswordHash,
    phone: "+62 813-7700-2002",
    status: "ACTIVE",
    roleCode: "IT_SUPPORT",
    departmentId: departments[0].id,
    lastLoginAt: hoursAgo(3),
    notificationPreferences: { ticket: true, comment: true, finished: true },
  },
  {
    id: "33333333-3333-4333-8333-333333333306",
    employeeNumber: "HIT-0001",
    name: "Maya Lestari",
    email: "maya.lestari@jagatsatwa.id",
    passwordHash: seedPasswordHash,
    phone: "+62 811-9900-3001",
    status: "ACTIVE",
    roleCode: "HEAD_IT",
    departmentId: departments[0].id,
    lastLoginAt: hoursAgo(1),
    notificationPreferences: { ticket: true, comment: true, finished: true },
  },
  {
    id: "33333333-3333-4333-8333-333333333307",
    employeeNumber: "ADM-0001",
    name: "Admin Sistem",
    email: "admin@jagatsatwa.id",
    passwordHash: seedPasswordHash,
    phone: "+62 811-9900-4001",
    status: "ACTIVE",
    roleCode: "SUPERADMIN",
    departmentId: departments[0].id,
    lastLoginAt: hoursAgo(1),
    notificationPreferences: { ticket: true, comment: true, finished: true },
  },
];

const categories: StoreCategory[] = [
  { id: "44444444-4444-4444-8444-444444444401", code: "HARDWARE", name: "Hardware" },
  { id: "44444444-4444-4444-8444-444444444402", code: "SOFTWARE", name: "Software" },
  { id: "44444444-4444-4444-8444-444444444403", code: "NETWORK", name: "Jaringan" },
  { id: "44444444-4444-4444-8444-444444444404", code: "ACCESS", name: "Akses & Akun" },
  { id: "44444444-4444-4444-8444-444444444405", code: "OTHER", name: "Lainnya" },
];

const slaConfigs: StoreSlaConfig[] = [
  { id: "55555555-5555-4555-8555-555555555501", name: "SLA Rendah", priority: "LOW", responseMinutes: 480, resolutionMinutes: 2880, isActive: true },
  { id: "55555555-5555-4555-8555-555555555502", name: "SLA Sedang", priority: "MEDIUM", responseMinutes: 240, resolutionMinutes: 1440, isActive: true },
  { id: "55555555-5555-4555-8555-555555555503", name: "SLA Tinggi", priority: "HIGH", responseMinutes: 60, resolutionMinutes: 480, isActive: true },
  { id: "55555555-5555-4555-8555-555555555504", name: "SLA Kritis", priority: "CRITICAL", responseMinutes: 15, resolutionMinutes: 120, isActive: true },
];

const tickets: StoreTicket[] = [
  {
    id: "66666666-6666-4666-8666-666666666601",
    ticketNumber: "JSN-2026-000001",
    title: "Laptop kasir loket Dunia Air Tawar tidak dapat menyala",
    description: "Laptop Dell Latitude di loket utama tidak merespons saat tombol power ditekan meskipun lampu adaptor menyala. Sudah dicoba cabut pasang kabel daya.",
    status: "IN_PROGRESS",
    priority: "HIGH",
    requesterId: users[0].id,
    assigneeId: users[3].id,
    departmentId: departments[0].id,
    categoryId: categories[0].id,
    slaConfigId: slaConfigs[2].id,
    responseDueAt: hoursAgo(2),
    resolutionDueAt: hoursFromNow(3),
    firstRespondedAt: hoursAgo(3),
    resolvedAt: null,
    closedAt: null,
    createdAt: hoursAgo(4),
    updatedAt: hoursAgo(1),
    rating: null,
  },
  {
    id: "66666666-6666-4666-8666-666666666602",
    ticketNumber: "JSN-2026-000002",
    title: "Permintaan akses aplikasi absensi staf baru",
    description: "Mohon dibuatkan akses ke aplikasi absensi dan portal karyawan untuk dua anggota baru di unit Museum Serangga yang mulai aktif pekan ini.",
    status: "IN_PROGRESS",
    priority: "MEDIUM",
    requesterId: users[1].id,
    assigneeId: users[4].id,
    departmentId: departments[1].id,
    categoryId: categories[3].id,
    slaConfigId: slaConfigs[1].id,
    responseDueAt: hoursFromNow(2),
    resolutionDueAt: hoursFromNow(16),
    firstRespondedAt: hoursAgo(1),
    resolvedAt: null,
    closedAt: null,
    createdAt: hoursAgo(5),
    updatedAt: hoursAgo(1),
    rating: null,
  },
  {
    id: "66666666-6666-4666-8666-666666666603",
    ticketNumber: "JSN-2026-000003",
    title: "Koneksi Wi-Fi area operasional Museum Komodo putus-putus",
    description: "Sejak pukul 08.00 WIB jaringan Wi-Fi operasional di lantai 1 sering disconnect dan memperlambat sinkronisasi tiket pengunjung.",
    status: "OPEN",
    priority: "CRITICAL",
    requesterId: users[2].id,
    assigneeId: null,
    departmentId: departments[2].id,
    categoryId: categories[2].id,
    slaConfigId: slaConfigs[3].id,
    responseDueAt: hoursFromNow(0.25),
    resolutionDueAt: hoursFromNow(1.5),
    firstRespondedAt: null,
    resolvedAt: null,
    closedAt: null,
    createdAt: hoursAgo(0.5),
    updatedAt: hoursAgo(0.5),
    rating: null,
  },
  {
    id: "66666666-6666-4666-8666-666666666604",
    ticketNumber: "JSN-2026-000004",
    title: "Instalasi perangkat lunak desain untuk tim edukasi",
    description: "Membutuhkan instalasi aplikasi desain grafis berlisensi pada workstation tim komunikasi di Dunia Air Tawar.",
    status: "RESOLVED",
    priority: "LOW",
    requesterId: users[0].id,
    assigneeId: users[3].id,
    departmentId: departments[0].id,
    categoryId: categories[1].id,
    slaConfigId: slaConfigs[0].id,
    responseDueAt: daysAgo(1),
    resolutionDueAt: hoursFromNow(12),
    firstRespondedAt: daysAgo(2),
    resolvedAt: hoursAgo(6),
    closedAt: null,
    createdAt: daysAgo(2),
    updatedAt: hoursAgo(6),
    rating: null,
  },
  {
    id: "66666666-6666-4666-8666-666666666605",
    ticketNumber: "JSN-2026-000005",
    title: "Printer tiket lantai dua mencetak halaman kosong",
    description: "Printer thermal di meja layanan menghasilkan kertas kosong meski status ready di komputer kasir. Toner/roll sudah diganti.",
    status: "PENDING",
    priority: "MEDIUM",
    requesterId: users[1].id,
    assigneeId: users[4].id,
    departmentId: departments[1].id,
    categoryId: categories[0].id,
    slaConfigId: slaConfigs[1].id,
    responseDueAt: hoursAgo(10),
    resolutionDueAt: hoursAgo(1),
    firstRespondedAt: hoursAgo(14),
    resolvedAt: null,
    closedAt: null,
    createdAt: daysAgo(1),
    updatedAt: hoursAgo(2),
    rating: null,
  },
  {
    id: "66666666-6666-4666-8666-666666666606",
    ticketNumber: "JSN-2026-000006",
    title: "Permintaan monitor tambahan ruang monitoring",
    description: "Membutuhkan satu unit monitor tambahan 24 inci untuk pemantauan dashboard operasional harian.",
    status: "CLOSED",
    priority: "LOW",
    requesterId: users[2].id,
    assigneeId: users[3].id,
    departmentId: departments[2].id,
    categoryId: categories[4].id,
    slaConfigId: slaConfigs[0].id,
    responseDueAt: daysAgo(4),
    resolutionDueAt: daysAgo(3),
    firstRespondedAt: daysAgo(5),
    resolvedAt: daysAgo(4),
    closedAt: daysAgo(3),
    createdAt: daysAgo(5),
    updatedAt: daysAgo(3),
    rating: { score: 5, comment: "Penanganan cepat dan rapi.", createdAt: daysAgo(3) },
  },
  {
    id: "66666666-6666-4666-8666-666666666607",
    ticketNumber: "JSN-2026-000007",
    title: "Reset akun VPN untuk akses laporan lapangan",
    description: "Akun VPN terkunci setelah 3 kali salah kata sandi saat bertugas di area Farm House.",
    status: "OPEN",
    priority: "HIGH",
    requesterId: users[0].id,
    assigneeId: null,
    departmentId: departments[4].id,
    categoryId: categories[3].id,
    slaConfigId: slaConfigs[2].id,
    responseDueAt: hoursFromNow(0.8),
    resolutionDueAt: hoursFromNow(7),
    firstRespondedAt: null,
    resolvedAt: null,
    closedAt: null,
    createdAt: hoursAgo(0.2),
    updatedAt: hoursAgo(0.2),
    rating: null,
  },
];

const histories: StoreHistory[] = [
  { id: crypto.randomUUID(), ticketId: tickets[0].id, actorId: users[0].id, action: "CREATED", description: "Tiket dibuat oleh Budi Santoso", createdAt: hoursAgo(4) },
  { id: crypto.randomUUID(), ticketId: tickets[0].id, actorId: users[3].id, action: "ASSIGNED", description: "Tiket diambil oleh Rina Kurnia", createdAt: hoursAgo(3) },
  { id: crypto.randomUUID(), ticketId: tickets[1].id, actorId: users[1].id, action: "CREATED", description: "Tiket dibuat oleh Siti Rahma", createdAt: hoursAgo(5) },
  { id: crypto.randomUUID(), ticketId: tickets[1].id, actorId: users[4].id, action: "ASSIGNED", description: "Tiket diambil oleh Dewa Wijaya", createdAt: hoursAgo(2) },
  { id: crypto.randomUUID(), ticketId: tickets[2].id, actorId: users[2].id, action: "CREATED", description: "Tiket dibuat oleh Andi Pratama", createdAt: hoursAgo(0.5) },
  { id: crypto.randomUUID(), ticketId: tickets[3].id, actorId: users[3].id, action: "RESOLVED", description: "Aplikasi telah terpasang dan diuji coba", createdAt: hoursAgo(6) },
  { id: crypto.randomUUID(), ticketId: tickets[4].id, actorId: users[4].id, action: "ESCALATED", description: "Dieskalasikan ke Head IT karena indikasi kerusakan modul printhead", createdAt: hoursAgo(2) },
  { id: crypto.randomUUID(), ticketId: tickets[5].id, actorId: users[3].id, action: "CLOSED", description: "Monitor terpasang dan dikonfirmasi oleh pelapor", createdAt: daysAgo(3) },
];

const comments: StoreComment[] = [
  { id: crypto.randomUUID(), ticketId: tickets[0].id, authorId: users[3].id, body: "Sedang dilakukan pengecekan baterai dan motherboard di meja teknisi.", type: "PUBLIC", createdAt: hoursAgo(2.5) },
  { id: crypto.randomUUID(), ticketId: tickets[0].id, authorId: users[3].id, body: "Catatan internal: adaptor output normal 19.5V, kemungkinan IC power.", type: "INTERNAL", createdAt: hoursAgo(2) },
  { id: crypto.randomUUID(), ticketId: tickets[3].id, authorId: users[3].id, body: "Instalasi selesai dan lisensi sudah diaktifkan. Silakan cek dan konfirmasi selesai.", type: "PUBLIC", createdAt: hoursAgo(6) },
];

const workLogs: StoreWorkLog[] = [
  { id: crypto.randomUUID(), ticketId: tickets[0].id, userId: users[3].id, minutes: 35, description: "Uji tegangan adaptor dan pembongkaran casing bawah", createdAt: hoursAgo(2) },
  { id: crypto.randomUUID(), ticketId: tickets[3].id, userId: users[3].id, minutes: 50, description: "Instalasi paket aplikasi desain dan aktivasi lisensi", createdAt: hoursAgo(6) },
  { id: crypto.randomUUID(), ticketId: tickets[5].id, userId: users[3].id, minutes: 40, description: "Pemasangan dan kalibrasi monitor tambahan", createdAt: daysAgo(4) },
];

const attachments: StoreAttachment[] = [];

const escalations: StoreEscalation[] = [
  {
    id: "77777777-7777-4777-8777-777777777701",
    ticketId: tickets[4].id,
    fromUserId: users[4].id,
    toUserId: users[5].id,
    reason: "Komponen printhead tidak tersedia di stok gudang internal, membutuhkan persetujuan pengadaan vendor.",
    instruction: null,
    status: "PENDING",
    createdAt: hoursAgo(2),
    resolvedAt: null,
  },
];

const approvals: StoreApproval[] = [
  {
    id: "88888888-8888-4888-8888-888888888801",
    ticketId: tickets[4].id,
    approverId: users[5].id,
    requesterName: users[4].name,
    status: "PENDING",
    note: null,
    createdAt: hoursAgo(2),
    decidedAt: null,
  },
  {
    id: "88888888-8888-4888-8888-888888888802",
    ticketId: tickets[5].id,
    approverId: users[5].id,
    requesterName: users[3].name,
    status: "APPROVED",
    note: "Disetujui menggunakan unit cadangan ruang inventaris.",
    createdAt: daysAgo(5),
    decidedAt: daysAgo(4),
  },
];

const knowledgeCategories: StoreKnowledgeCategory[] = [
  { id: "99999999-9999-4999-8999-999999999901", name: "Panduan Dasar", description: "Panduan umum akun, email, dan aplikasi internal." },
  { id: "99999999-9999-4999-8999-999999999902", name: "Jaringan & VPN", description: "Panduan koneksi Wi-Fi operasional dan VPN." },
  { id: "99999999-9999-4999-8999-999999999903", name: "Perangkat Keras", description: "Troubleshooting laptop, printer loket, dan perangkat kasir." },
];

const knowledgeArticles: StoreKnowledgeArticle[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01",
    title: "Panduan Reset Password Akun",
    slug: "panduan-reset-password-akun",
    summary: "Langkah mandiri untuk memulihkan akses akun melalui menu Lupa Password atau pengajuan tiket akses.",
    content: "1. Buka halaman Login Helpdesk dan klik tab 'Lupa Password'.\n2. Masukkan alamat email @jagatsatwa.id yang terdaftar untuk mendapatkan kode pemulihan.\n3. Buat password baru minimal 8 karakter dengan kombinasi huruf dan angka.\n4. Jika akun terkunci atau email belum terdaftar, buat tiket pada kategori Akses & Akun.",
    status: "PUBLISHED",
    categoryId: knowledgeCategories[0].id,
    authorId: users[5].id,
    helpfulYes: 18,
    helpfulNo: 1,
    createdAt: daysAgo(20),
    updatedAt: daysAgo(2),
  },
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02",
    title: "Mengatasi Koneksi Wi-Fi Operasional Melambat",
    slug: "mengatasi-koneksi-wifi-operasional",
    summary: "Langkah diagnostik awal sebelum melaporkan gangguan jaringan di unit kerja.",
    content: "1. Pastikan perangkat terhubung ke SSID resmi 'JSN-Internal', bukan jaringan tamu.\n2. Matikan Wi-Fi selama 10 detik lalu sambungkan kembali.\n3. Uji akses portal internal pada perangkat lain di ruangan yang sama.\n4. Jika seluruh perangkat mengalami gangguan serupa, segera buat tiket prioritas Tinggi pada kategori Jaringan.",
    status: "PUBLISHED",
    categoryId: knowledgeCategories[1].id,
    authorId: users[3].id,
    helpfulYes: 12,
    helpfulNo: 2,
    createdAt: daysAgo(15),
    updatedAt: daysAgo(5),
  },
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03",
    title: "Pengecekan Awal Printer Thermal Loket",
    slug: "pengecekan-awal-printer-thermal",
    summary: "Memeriksa gulungan kertas thermal, kabel USB, dan status antrean cetak.",
    content: "1. Pastikan sisi mengkilap kertas thermal menghadap ke kepala cetak.\n2. Cabut dan pasang kembali kabel USB/LAN printer.\n3. Buka Devices and Printers -> pastikan tidak ada dokumen berstatus Error atau Paused.\n4. Lakukan test print sebelum menghubungi IT Support.",
    status: "PUBLISHED",
    categoryId: knowledgeCategories[2].id,
    authorId: users[4].id,
    helpfulYes: 9,
    helpfulNo: 0,
    createdAt: daysAgo(10),
    updatedAt: daysAgo(3),
  },
];

const knowledgeProposals: StoreKnowledgeProposal[] = [
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01",
    type: "NEW",
    title: "Prosedur Peminjaman Perangkat Cadangan Event",
    content: "Panduan pengajuan peminjaman laptop, tablet, dan router portable minimal H-3 sebelum kegiatan operasional lapangan.",
    categoryId: knowledgeCategories[0].id,
    authorId: users[3].id,
    status: "PENDING",
    note: null,
    createdAt: daysAgo(1),
  },
];

const notifications: StoreNotification[] = [
  {
    id: crypto.randomUUID(),
    userId: users[0].id,
    ticketId: tickets[3].id,
    type: "TICKET_UPDATED",
    title: "Tiket JSN-2026-000004 Selesai",
    message: "Rina Kurnia menandai tiket instalasi aplikasi desain sebagai selesai. Silakan berikan konfirmasi dan penilaian.",
    readAt: null,
    createdAt: hoursAgo(6),
  },
  {
    id: crypto.randomUUID(),
    userId: users[0].id,
    ticketId: tickets[0].id,
    type: "TICKET_COMMENT",
    title: "Komentar Baru di JSN-2026-000001",
    message: "Rina Kurnia: Sedang dilakukan pengecekan baterai dan motherboard di meja teknisi.",
    readAt: null,
    createdAt: hoursAgo(2.5),
  },
  {
    id: crypto.randomUUID(),
    userId: users[3].id,
    ticketId: tickets[2].id,
    type: "SLA_WARNING",
    title: "Tiket Kritis Baru di Antrean",
    message: "JSN-2026-000003: Koneksi Wi-Fi area operasional Museum Komodo putus-putus.",
    readAt: null,
    createdAt: hoursAgo(0.5),
  },
  {
    id: crypto.randomUUID(),
    userId: users[5].id,
    ticketId: tickets[4].id,
    type: "APPROVAL_REQUIRED",
    title: "Eskalasi & Persetujuan Diperlukan",
    message: "Dewa Wijaya mengeskalasikan JSN-2026-000005 dan membutuhkan keputusan Head IT.",
    readAt: null,
    createdAt: hoursAgo(2),
  },
  {
    id: crypto.randomUUID(),
    userId: users[6].id,
    ticketId: null,
    type: "SYSTEM",
    title: "Backup Otomatis Berhasil",
    message: "Backup sistem mingguan selesai tanpa kendala.",
    readAt: null,
    createdAt: daysAgo(1),
  },
];

const assets: StoreAsset[] = [
  {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccc01",
    assetTag: "AST-LAP-0001",
    name: "Laptop Dell Latitude 5430",
    type: "Laptop",
    serialNumber: "DL-JSN-0001",
    status: "ASSIGNED",
    custodianId: users[0].id,
    departmentId: departments[0].id,
    location: "Dunia Air Tawar",
    warrantyUntil: "2027-08-15",
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccc02",
    assetTag: "AST-PRT-0002",
    name: "Printer Thermal Epson TM-T82",
    type: "Printer",
    serialNumber: "EP-JSN-0042",
    status: "MAINTENANCE",
    custodianId: users[1].id,
    departmentId: departments[1].id,
    location: "Museum Serangga",
    warrantyUntil: "2026-11-30",
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccc03",
    assetTag: "AST-NET-0001",
    name: "Router Mikrotik RB4011",
    type: "Network Device",
    serialNumber: "RT-JSN-0001",
    status: "AVAILABLE",
    custodianId: null,
    departmentId: departments[0].id,
    location: "Ruang Server DAT",
    warrantyUntil: "2028-02-01",
  },
];

const auditLogs: StoreAuditLog[] = [
  { id: crypto.randomUUID(), actorId: users[6].id, ticketId: null, action: "SYSTEM_SEED", entity: "SystemSetting", entityId: null, ipAddress: "127.0.0.1", createdAt: daysAgo(2) },
  { id: crypto.randomUUID(), actorId: users[4].id, ticketId: tickets[4].id, action: "TICKET_ESCALATED", entity: "Ticket", entityId: tickets[4].id, ipAddress: "10.12.4.18", createdAt: hoursAgo(2) },
  { id: crypto.randomUUID(), actorId: users[3].id, ticketId: tickets[3].id, action: "TICKET_RESOLVED", entity: "Ticket", entityId: tickets[3].id, ipAddress: "10.12.4.15", createdAt: hoursAgo(6) },
];

const workflowRules: StoreWorkflowRule[] = [
  { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd01", name: "Notifikasi Otomatis Tiket Kritis", trigger: "TICKET_CREATED", action: "NOTIFY", priority: "CRITICAL", isActive: true },
  { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd02", name: "Eskalasi Pelanggaran SLA", trigger: "SLA_BREACHED", action: "ESCALATE", isActive: true },
];

const notificationTemplates: StoreNotificationTemplate[] = [
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01",
    code: "TICKET_CREATED",
    name: "Tiket Baru Dibuat",
    subject: "[{id_tiket}] Permintaan Bantuan Anda Diterima",
    body: "Halo {nama},\n\nTiket Anda dengan nomor {id_tiket} telah kami terima dan sedang menunggu penanganan tim IT Support Jagat Satwa Nusantara.",
    isActive: true,
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02",
    code: "TICKET_RESOLVED",
    name: "Tiket Selesai Ditangani",
    subject: "[{id_tiket}] Tiket Telah Diselesaikan",
    body: "Halo {nama},\n\nTiket {id_tiket} telah ditandai selesai oleh teknisi kami. Mohon konfirmasi penyelesaian dan berikan penilaian layanan.",
    isActive: true,
  },
];

const integrations: StoreIntegration[] = [
  {
    code: "cloudinary",
    name: "Cloudinary Media Storage",
    configured: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET),
    connected: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET),
    endpoint: "https://api.cloudinary.com",
  },
  {
    code: "smtp",
    name: "SMTP Email Gateway",
    configured: Boolean(process.env.SMTP_HOST),
    connected: false,
    endpoint: process.env.SMTP_HOST || "smtp.jagatsatwa.id",
  },
  {
    code: "sso",
    name: "Google Workspace SSO",
    configured: false,
    connected: false,
    endpoint: "https://accounts.google.com",
  },
];

const backups: StoreBackup[] = [
  { id: "ffffffff-ffff-4fff-8fff-ffffffffff01", fileName: "jsn-helpdesk-2026-12-07.sql.gz", status: "COMPLETED", sizeBytes: 4281920, createdAt: daysAgo(1) },
  { id: "ffffffff-ffff-4fff-8fff-ffffffffff02", fileName: "jsn-helpdesk-2026-11-30.sql.gz", status: "COMPLETED", sizeBytes: 4102400, createdAt: daysAgo(8) },
];

const systemSettings: { key: string; value: string }[] = [
  { key: "company_name", value: "Jagat Satwa Nusantara" },
  { key: "timezone", value: "Asia/Jakarta" },
  { key: "default_language", value: "id-ID" },
  { key: "session_timeout_minutes", value: "15" },
  { key: "min_password_length", value: "8" },
];

const permissionMatrix: PermissionMatrixRow[] = [
  { feature: "Buat & Pantau Tiket Sendiri", EMPLOYEE: true, IT_SUPPORT: true, HEAD_IT: true, SUPERADMIN: true },
  { feature: "Ambil & Tangani Antrean Tiket", EMPLOYEE: false, IT_SUPPORT: true, HEAD_IT: true, SUPERADMIN: true },
  { feature: "Eskalasi & Catat Waktu Kerja", EMPLOYEE: false, IT_SUPPORT: true, HEAD_IT: true, SUPERADMIN: true },
  { feature: "Penugasan Ulang & Persetujuan", EMPLOYEE: false, IT_SUPPORT: false, HEAD_IT: true, SUPERADMIN: true },
  { feature: "Monitoring SLA & Laporan Eksekutif", EMPLOYEE: false, IT_SUPPORT: false, HEAD_IT: true, SUPERADMIN: true },
  { feature: "Kelola Pengguna, Role & Pengaturan Sistem", EMPLOYEE: false, IT_SUPPORT: false, HEAD_IT: false, SUPERADMIN: true },
];

const policyProposals: { id: string; type: string; proposal: string; authorId: string; createdAt: string }[] = [];

export const store = {
  departments,
  roles,
  users,
  refreshTokens: [] as StoreRefreshToken[],
  passwordResetTokens: [] as StorePasswordResetToken[],
  categories,
  slaConfigs,
  tickets,
  ticketCounter: 8,
  histories,
  comments,
  workLogs,
  attachments,
  escalations,
  approvals,
  knowledgeCategories,
  knowledgeArticles,
  knowledgeProposals,
  notifications,
  assets,
  auditLogs,
  workflowRules,
  notificationTemplates,
  integrations,
  backups,
  maintenanceMode: false,
  systemSettings,
  permissionMatrix,
  policyProposals,
};

export function hasConfiguredDatabaseUrl() {
  const url = process.env.DATABASE_URL?.trim() ?? "";
  if (!url) return false;
  if (url.includes("USER:PASSWORD@HOST") || url.includes("@HOST:5432") || url.includes("postgresql://USER:")) {
    return false;
  }
  return true;
}

export function useInMemoryStore() {
  return !hasConfiguredDatabaseUrl();
}

export function getRoleByCode(code: string) {
  return store.roles.find((r) => r.code === code) ?? { id: "unknown", code: code as RoleCode, name: code };
}

export function getDepartmentById(id: string | null) {
  if (!id) return null;
  const dept = store.departments.find((d) => d.id === id);
  return dept ? { id: dept.id, code: dept.code, name: dept.name } : null;
}

export function presentStoreUser(user: StoreUser) {
  const role = getRoleByCode(user.roleCode);
  const department = getDepartmentById(user.departmentId);
  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    email: user.email,
    phone: user.phone,
    status: user.status,
    role: { code: role.code, name: role.name },
    department: department ? { id: department.id, code: department.code, name: department.name } : null,
    notificationPreferences: user.notificationPreferences,
  };
}

export function generateTicketNumber() {
  const year = new Date().getFullYear();
  const seq = store.ticketCounter++;
  return `JSN-${year}-${String(seq).padStart(6, "0")}`;
}

export function pushNotification(userId: string, type: string, title: string, message: string, ticketId: string | null = null) {
  const user = store.users.find((u) => u.id === userId);
  if (!user) return;
  store.notifications.unshift({
    id: crypto.randomUUID(),
    userId,
    ticketId,
    type,
    title,
    message,
    readAt: null,
    createdAt: new Date().toISOString(),
  });
}

export function recordAudit(actorId: string | null, action: string, entity: string, entityId: string | null, ticketId: string | null = null, ipAddress: string | null = "127.0.0.1") {
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    actorId,
    ticketId,
    action,
    entity,
    entityId,
    ipAddress,
    createdAt: new Date().toISOString(),
  });
}

export function evaluateSlaStatus(ticket: StoreTicket): "RUNNING" | "PAUSED" | "BREACHED" | "MET" {
  if (ticket.status === "RESOLVED" || ticket.status === "CLOSED") {
    const resolvedTime = ticket.resolvedAt ? new Date(ticket.resolvedAt).getTime() : Date.now();
    return resolvedTime <= new Date(ticket.resolutionDueAt).getTime() ? "MET" : "BREACHED";
  }
  if (ticket.status === "PENDING") return "PAUSED";
  return Date.now() > new Date(ticket.resolutionDueAt).getTime() ? "BREACHED" : "RUNNING";
}

export function presentTicket(ticket: StoreTicket, includeInternal = false) {
  const category = store.categories.find((c) => c.id === ticket.categoryId) ?? { id: ticket.categoryId, code: "OTHER", name: "Lainnya" };
  const requester = store.users.find((u) => u.id === ticket.requesterId);
  const assignee = ticket.assigneeId ? store.users.find((u) => u.id === ticket.assigneeId) : null;
  const ticketAttachments = store.attachments
    .filter((a) => a.ticketId === ticket.id)
    .map((a) => ({ id: a.id, fileName: a.fileName, mimeType: a.mimeType, sizeBytes: a.sizeBytes, url: a.url }));
  const ticketHistories = store.histories
    .filter((h) => h.ticketId === ticket.id)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .map((h) => ({
      id: h.id,
      action: h.action,
      description: h.description,
      createdAt: h.createdAt,
      actor: h.actorId ? { name: store.users.find((u) => u.id === h.actorId)?.name ?? "Pengguna" } : null,
    }));
  const ticketComments = store.comments
    .filter((c) => c.ticketId === ticket.id && (includeInternal || c.type === "PUBLIC"))
    .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
    .map((c) => ({
      id: c.id,
      body: c.body,
      type: c.type,
      createdAt: c.createdAt,
      author: c.authorId ? { name: store.users.find((u) => u.id === c.authorId)?.name ?? "Pengguna" } : null,
    }));
  const ticketWorkLogs = store.workLogs
    .filter((w) => w.ticketId === ticket.id)
    .map((w) => ({
      id: w.id,
      minutes: w.minutes,
      description: w.description,
      createdAt: w.createdAt,
      user: { name: store.users.find((u) => u.id === w.userId)?.name ?? "Teknisi" },
    }));

  return {
    id: ticket.id,
    ticketNumber: ticket.ticketNumber,
    title: ticket.title,
    description: ticket.description,
    status: ticket.status,
    priority: ticket.priority,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    category: { id: category.id, name: category.name },
    requester: requester ? { id: requester.id, name: requester.name } : undefined,
    assignee: assignee ? { id: assignee.id, name: assignee.name } : null,
    sla: {
      responseDueAt: ticket.responseDueAt,
      resolutionDueAt: ticket.resolutionDueAt,
      resolutionStatus: evaluateSlaStatus(ticket),
    },
    attachments: ticketAttachments,
    histories: ticketHistories,
    comments: ticketComments,
    workLogs: ticketWorkLogs,
    rating: ticket.rating,
  };
}
