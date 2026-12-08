"use client";

import { BookOpen, ClipboardList, FileBarChart, Laptop, LayoutDashboard, Route, Ticket } from "lucide-react";
import { WorkspaceShell, type NavItem } from "./workspace-shell";

const links: NavItem[] = [
  { href: "/support/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/support/queue", label: "Antrean Tiket", icon: ClipboardList },
  { href: "/support/tickets", label: "Tiket Saya", icon: Ticket },
  { href: "/support/escalations", label: "Eskalasi", icon: Route },
  { href: "/support/knowledge", label: "Knowledge Base", icon: BookOpen },
  { href: "/support/assets", label: "Aset Pengguna", icon: Laptop },
  { href: "/support/reports", label: "Laporan Saya", icon: FileBarChart },
];

export function SupportShell({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceShell
      portalLabel="Portal IT Support"
      allowedRole="IT_SUPPORT"
      homeHref="/support/dashboard"
      profileHref="/support/profile"
      notificationsHref="/support/notifications"
      searchHref="/support/tickets"
      searchPlaceholder="Cari tiket yang ditangani..."
      navItems={links}
    >
      {children}
    </WorkspaceShell>
  );
}
