"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  CircleUserRound,
  LogOut,
  Menu,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "../lib/api";
import type { User } from "../lib/types";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const roleHomeMap: Record<string, string> = {
  EMPLOYEE: "/dashboard",
  IT_SUPPORT: "/support/dashboard",
  HEAD_IT: "/head/dashboard",
  SUPERADMIN: "/admin/dashboard",
};

export function WorkspaceShell({
  portalLabel,
  allowedRole,
  homeHref,
  profileHref,
  notificationsHref,
  searchHref,
  searchPlaceholder = "Cari tiket atau artikel...",
  navItems,
  children,
}: {
  portalLabel: string;
  allowedRole: "EMPLOYEE" | "IT_SUPPORT" | "HEAD_IT" | "SUPERADMIN";
  homeHref: string;
  profileHref: string;
  notificationsHref: string;
  searchHref: string;
  searchPlaceholder?: string;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [unread, setUnread] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let cancelled = false;
    void apiFetch<{ data: { user: User } }>("/api/auth/me")
      .then((result) => {
        if (cancelled) return;
        const roleCode = result.data.user.role.code;
        if (roleCode !== allowedRole) {
          router.replace(roleHomeMap[roleCode] ?? "/login");
          return;
        }
        setUser(result.data.user);
      })
      .catch(() => {
        if (!cancelled) router.replace("/login");
      });

    void apiFetch<{ data: { unreadCount: number } }>("/api/notifications/unread-count")
      .then((result) => {
        if (!cancelled) setUnread(result.data.unreadCount);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [allowedRole, router]);

  async function logout() {
    await apiFetch<void>("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/login");
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const q = searchTerm.trim();
    router.push(q ? `${searchHref}?q=${encodeURIComponent(q)}` : searchHref);
  }

  const activeNavHref = navItems
    .filter(
      ({ href }) =>
        pathname === href ||
        (href !== homeHref && href !== "/dashboard" && pathname.startsWith(`${href}/`)),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-stone-950/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-stone-800/80 bg-[#1C1412] text-stone-100 transition-transform duration-150 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-stone-800/80 px-5">
          <Link href={homeHref} onClick={() => setSidebarOpen(false)} className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/15 bg-white p-0.5 shadow-xs">
              <img
                src="/images/jsnn.jpg"
                alt="Logo Jagat Satwa Nusantara"
                className="h-full w-full object-contain"
              />
            </span>
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-tight text-white">
                Jagat Satwa
              </span>
              <span className="block truncate text-[11px] font-medium text-stone-400">
                {portalLabel}
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white lg:hidden"
            aria-label="Tutup menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = href === activeNavHref;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[#6B2D26] text-white"
                    : "text-stone-300 hover:bg-stone-800/75 hover:text-white"
                }`}
              >
                <Icon size={17} className="shrink-0" />
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-stone-800/80 p-3">
          <Link
            href={profileHref}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              pathname === profileHref
                ? "bg-[#6B2D26] text-white"
                : "text-stone-300 hover:bg-stone-800/75 hover:text-white"
            }`}
          >
            <CircleUserRound size={17} className="shrink-0" />
            <span>Profil Saya</span>
          </Link>
          <button
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-stone-300 transition-colors hover:bg-stone-800/75 hover:text-white"
          >
            <LogOut size={17} className="shrink-0" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-stone-200 bg-white/95 px-4 backdrop-blur sm:px-8">
          <div className="flex flex-1 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu size={20} />
            </button>
            <form onSubmit={handleSearch} className="hidden w-full max-w-sm md:block">
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-2.5 text-stone-400" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#6B2D26] focus:bg-white focus:ring-4 focus:ring-[#6B2D26]/15"
                />
              </div>
            </form>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={notificationsHref}
              className="relative rounded-lg p-2 text-stone-600 transition-colors hover:bg-stone-100"
              aria-label="Notifikasi"
            >
              <Bell size={19} />
              {unread > 0 && (
                <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-stone-100"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#6B2D26]/10 text-xs font-bold text-[#6B2D26]">
                  {user?.name?.slice(0, 1) ?? "?"}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-36 truncate text-sm font-semibold text-stone-900">
                    {user?.name ?? "Memuat..."}
                  </span>
                  <span className="block text-[11px] text-stone-500">
                    {user?.department?.name ?? user?.role.name ?? portalLabel}
                  </span>
                </span>
                <ChevronDown size={15} className="text-stone-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-12 w-48 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg">
                  <Link
                    href={profileHref}
                    onClick={() => setProfileOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                  >
                    Profil Saya
                  </Link>
                  <button
                    onClick={logout}
                    className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
