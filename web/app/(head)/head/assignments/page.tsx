"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Ticket, User } from "../../../../lib/types";
import { Card, EmptyState, ErrorState, LoadingState, PageTitle, StatusBadge } from "../../../../components/ui";

type Workload = User & { activeTickets: number; tickets: Ticket[] };

export default function AssignmentsPage() {
  const [items, setItems] = useState<Workload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ data: { technicians: Workload[] } }>("/api/head/assignments/workload")
      .then((result) => setItems(result.data.technicians))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Beban kerja belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageTitle
        eyebrow="Distribusi Pekerjaan"
        title="Penugasan dan Beban Kerja"
        description="Pantau kapasitas penanganan aktif setiap teknisi IT Support untuk pemerataan antrean."
      />

      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <Card>
          <LoadingState rows={4} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Data teknisi belum tersedia"
            description="Beban kerja teknisi akan muncul saat teknisi terdaftar."
          />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {items.map((technician) => (
            <Card key={technician.id} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#6B2D26]/10 font-bold text-[#6B2D26]">
                    {technician.name.slice(0, 1)}
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-stone-900">{technician.name}</h2>
                    <p className="text-xs text-stone-500">{technician.email}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-[#6B2D26] tabular-nums">{technician.activeTickets}</p>
                  <p className="text-xs text-stone-500">tiket aktif</p>
                </div>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-stone-100">
                <div
                  className="h-2 rounded-full bg-[#6B2D26] transition-all"
                  style={{ width: `${Math.min(100, technician.activeTickets * 15)}%` }}
                />
              </div>

              <div className="mt-4 space-y-2">
                {technician.tickets.length === 0 ? (
                  <p className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-400">
                    Tidak ada tiket aktif saat ini.
                  </p>
                ) : (
                  technician.tickets.slice(0, 4).map((ticket) => (
                    <Link
                      key={ticket.id}
                      href={`/head/tickets/${ticket.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-stone-200/70 bg-stone-50/60 p-3 text-sm transition-colors hover:border-[#D9B6AE] hover:bg-[#FBF4F2]/60"
                    >
                      <span className="truncate font-medium text-stone-800">
                        <span className="mr-2 font-mono text-xs font-semibold text-[#7A332A]">
                          {ticket.ticketNumber}
                        </span>
                        {ticket.title}
                      </span>
                      <StatusBadge value={ticket.priority} />
                    </Link>
                  ))
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
