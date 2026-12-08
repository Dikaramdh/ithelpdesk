"use client";

import {
  Boxes,
  FileBarChart,
  FileCog,
  Gauge,
  History,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UsersRound,
  Workflow,
} from "lucide-react";
import { WorkspaceShell, type NavItem } from "./workspace-shell";

const links: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard Sistem", icon: LayoutDashboard },
  { href: "/admin/users", label: "Manajemen Pengguna", icon: UsersRound },
  { href: "/admin/permissions", label: "Peran & Hak Akses", icon: ShieldCheck },
  { href: "/admin/tickets", label: "Pengaturan Tiket", icon: FileCog },
  { href: "/admin/sla", label: "Pengaturan SLA", icon: Gauge },
  { href: "/admin/workflows", label: "Workflow & Otomasi", icon: Workflow },
  { href: "/admin/templates", label: "Template Notifikasi", icon: FileCog },
  { href: "/admin/integrations", label: "Integrasi", icon: Boxes },
  { href: "/admin/assets", label: "Manajemen Aset", icon: Boxes },
  { href: "/admin/audit", label: "Log Audit", icon: History },
  { href: "/admin/backup", label: "Backup & Pemeliharaan", icon: Settings },
  { href: "/admin/settings", label: "Pengaturan Umum", icon: Settings },
  { href: "/admin/reports", label: "Laporan Global", icon: FileBarChart },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceShell
      portalLabel="Superadmin Console"
      allowedRole="SUPERADMIN"
      homeHref="/admin/dashboard"
      profileHref="/admin/profile"
      notificationsHref="/admin/notifications"
      searchHref="/admin/tickets"
      searchPlaceholder="Cari tiket global..."
      navItems={links}
    >
      {children}
    </WorkspaceShell>
  );
}
