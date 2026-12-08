"use client";

import {
  BookOpen,
  ClipboardCheck,
  FileBarChart,
  Gauge,
  LayoutDashboard,
  Settings2,
  ShieldAlert,
  Ticket,
  UsersRound,
} from "lucide-react";
import { WorkspaceShell, type NavItem } from "./workspace-shell";

const links: NavItem[] = [
  { href: "/head/dashboard", label: "Dashboard Eksekutif", icon: LayoutDashboard },
  { href: "/head/tickets", label: "Semua Tiket", icon: Ticket },
  { href: "/head/assignments", label: "Penugasan", icon: UsersRound },
  { href: "/head/escalations", label: "Eskalasi", icon: ShieldAlert },
  { href: "/head/approvals", label: "Persetujuan", icon: ClipboardCheck },
  { href: "/head/sla", label: "Monitoring SLA", icon: Gauge },
  { href: "/head/team", label: "Kinerja Tim", icon: UsersRound },
  { href: "/head/reports", label: "Laporan", icon: FileBarChart },
  { href: "/head/policies", label: "Kebijakan & SLA", icon: Settings2 },
  { href: "/head/knowledge", label: "Persetujuan KB", icon: BookOpen },
];

export function HeadShell({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceShell
      portalLabel="Portal Head IT"
      allowedRole="HEAD_IT"
      homeHref="/head/dashboard"
      profileHref="/head/profile"
      notificationsHref="/head/notifications"
      searchHref="/head/tickets"
      searchPlaceholder="Cari seluruh tiket..."
      navItems={links}
    >
      {children}
    </WorkspaceShell>
  );
}
