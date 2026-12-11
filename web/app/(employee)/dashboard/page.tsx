"use client";

import Link from "next/link";
import { ArrowRight, FilePlus2, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../lib/api";
import type { Ticket, User } from "../../../lib/types";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageTitle,
  SlaLabel,
  StatusBadge,
  inputClass,
} from "../../../components/ui";

export default function DashboardPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<{ data: { tickets: Ticket[] } }>("/api/tickets?mine=true"),
      apiFetch<{ data: { user: User } }>("/api/auth/me"),
    ])
      .then(([ticketResult, userResult]) => {
        setTickets(ticketResult.data.tickets);
        setUser(userResult.data.user);
      })
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Dashboard belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  const active = tickets.filter((ticket) => !["RESOLVED", "CLOSED", "CANCELLED"].includes(ticket.status)).length;
  const finished = tickets.filter((ticket) => ["RESOLVED", "CLOSED"].includes(ticket.status)).length;
  const pendingCount = tickets.filter((ticket) => ticket.status === "PENDING").length;
  const recentTickets = tickets.slice(0, 5);

  return (
    <div>
      <PageTitle
        eyebrow="Ringkasan Layanan"
        title={`Selamat datang${user ? `, ${user.name.split(" ")[0]}` : ""}`}
        description="Pantau permintaan bantuan IT Anda dan temukan panduan penyelesaian secara mandiri."
        action={
          <Link href="/tickets/new">
            <Button>
              <FilePlus2 size={16} />
              Buat Tiket Baru
            </Button>
          </Link>
        }
      />

      {error && <div className="mb-6"><ErrorState message={error} /></div>}

      {loading ? (
        <Card><LoadingState rows={4} /></Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <p className="text-xs font-medium text-slate-500">Tiket Aktif</p>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-950 tabular-nums">{active}</p>
              <p className="mt-1 text-xs text-slate-500">Sedang dalam antrean atau ditangani</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-medium text-slate-500">Tiket Selesai</p>
              <p className="mt-2 font-mono text-3xl font-bold text-emerald-700 tabular-nums">{finished}</p>
              <p className="mt-1 text-xs text-slate-500">Sudah diselesaikan atau ditutup</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-medium text-slate-500">Menunggu Respons</p>
              <p className="mt-2 font-mono text-3xl font-bold text-amber-700 tabular-nums">{pendingCount}</p>
              <p className="mt-1 text-xs text-slate-500">Memerlukan tindak lanjut</p>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
            <Card>
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-950">Tiket Terbaru</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Permintaan terakhir yang Anda ajukan</p>
                </div>
                <Link href="/tickets" className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A332A] hover:underline">
                  Lihat semua
                  <ArrowRight size={14} />
                </Link>
              </div>

              {recentTickets.length === 0 ? (
                <EmptyState
                  title="Belum ada tiket"
                  description="Buat tiket pertama Anda jika membutuhkan bantuan teknis tim IT."
                  action={
                    <Link href="/tickets/new">
                      <Button>Buat Tiket Baru</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentTickets.map((ticket) => (
                    <Link
                      href={`/tickets/${ticket.id}`}
                      key={ticket.id}
                      className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-[#7A332A]">{ticket.ticketNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ticket.category.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{new Date(ticket.createdAt).toLocaleDateString("id-ID")}</span>
                        </div>
                        <h3 className="mt-1 truncate text-sm font-semibold text-slate-900">{ticket.title}</h3>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <StatusBadge value={ticket.status} />
                        <SlaLabel dueAt={ticket.sla?.resolutionDueAt} status={ticket.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card className="h-fit p-5">
              <h2 className="text-sm font-bold text-slate-950">Knowledge Base</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Cari panduan mandiri sebelum membuat permintaan bantuan baru.
              </p>
              <form action="/knowledge" className="mt-4 flex gap-2">
                <input name="q" className={inputClass} placeholder="Contoh: reset password" />
                <Button type="submit" className="px-3" aria-label="Cari artikel">
                  <Search size={16} />
                </Button>
              </form>
              <Link
                href="/knowledge"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#7A332A] hover:underline"
              >
                Jelajahi semua artikel
                <ArrowRight size={14} />
              </Link>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
