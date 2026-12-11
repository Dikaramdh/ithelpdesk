"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Ticket } from "../../../../lib/types";
import { Card, EmptyState, ErrorState, LoadingState, PageTitle, SlaLabel, StatusBadge, inputClass } from "../../../../components/ui";

export default function MySupportTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    void apiFetch<{ data: { tickets: Ticket[] } }>("/api/support/tickets?mine=true")
      .then((result) => setTickets(result.data.tickets))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Tiket saya belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  const filtered = tickets.filter(
    (ticket) =>
      `${ticket.ticketNumber} ${ticket.title}`.toLowerCase().includes(query.toLowerCase()) &&
      (!status || ticket.status === status),
  );

  return (
    <div>
      <PageTitle
        eyebrow="Pekerjaan Aktif"
        title="Tiket Saya"
        description="Tiket yang sedang menjadi tanggung jawab Anda untuk diselesaikan."
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              className={`${inputClass} pl-10`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nomor atau judul tiket..."
            />
          </div>
          <select
            className={`${inputClass} sm:w-52`}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Semua status</option>
            <option value="IN_PROGRESS">Diproses</option>
            <option value="PENDING">Menunggu</option>
            <option value="RESOLVED">Selesai</option>
            <option value="CLOSED">Ditutup</option>
          </select>
        </div>

        {error ? (
          <div className="p-5">
            <ErrorState message={error} />
          </div>
        ) : loading ? (
          <LoadingState rows={4} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Belum ada tiket sesuai filter"
            description="Tiket yang Anda ambil dari antrean akan muncul di sini."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((ticket) => (
              <Link
                href={`/support/tickets/${ticket.id}`}
                key={ticket.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-[#7A332A]">{ticket.ticketNumber}</p>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-900">{ticket.title}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {ticket.requester?.name ?? "Pelapor"} · {ticket.category.name}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                  <SlaLabel dueAt={ticket.sla?.resolutionDueAt} status={ticket.status} />
                  <StatusBadge value={ticket.priority} />
                  <StatusBadge value={ticket.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
