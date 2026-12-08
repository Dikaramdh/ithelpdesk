"use client";

import { BookOpen, FilePlus2, LayoutDashboard, Star, Ticket } from "lucide-react";
import { WorkspaceShell, type NavItem } from "./workspace-shell";

const links: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tickets/new", label: "Buat Tiket", icon: FilePlus2 },
  { href: "/tickets", label: "Tiket Saya", icon: Ticket },
  { href: "/knowledge", label: "Knowledge Base", icon: BookOpen },
  { href: "/ratings", label: "Penilaian", icon: Star },
];

export function EmployeeShell({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceShell
      portalLabel="Portal Karyawan"
      allowedRole="EMPLOYEE"
      homeHref="/dashboard"
      profileHref="/profile"
      notificationsHref="/notifications"
      searchHref="/tickets"
      searchPlaceholder="Cari tiket saya..."
      navItems={links}
    >
      {children}
    </WorkspaceShell>
  );
}
