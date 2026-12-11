"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Escalation } from "../../../../lib/types";
import { Card, EmptyState, ErrorState, LoadingState, PageTitle, StatusBadge } from "../../../../components/ui";

export default function EscalationsPage() {
  const [items, setItems] = useState<Escalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ data: { escalations: Escalation[] } }>("/api/support/escalations")
      .then((result) => setItems(result.data.escalations))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Eskalasi belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageTitle
        eyebrow="Koordinasi Bantuan"
        title="Eskalasi"
        description="Pantau tiket yang Anda eskalasikan dan lihat arahan langsung dari Head IT."
      />

      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <Card>
          <LoadingState rows={3} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada eskalasi"
            description="Tiket yang dieskalasikan ke Head IT akan tampil di sini."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <Card key={item.id} className="p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <Link
                    href={`/support/tickets/${item.ticket.id}`}
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#7A332A] hover:underline"
                  >
                    {item.ticket.ticketNumber}
                    <ArrowRight size={13} />
                  </Link>
                  <h2 className="mt-1 text-base font-bold text-slate-900">{item.ticket.title}</h2>
                </div>
                <StatusBadge value={item.status} />
              </div>
              <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-slate-400">Alasan eskalasi</p>
                  <p className="mt-1 text-sm text-slate-700">{item.reason}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400">Arahan Head IT</p>
                  <p className="mt-1 text-sm text-slate-700">{item.instruction ?? "Menunggu arahan"}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400">Tanggal dibuat</p>
                  <p className="mt-1 text-sm text-slate-700 tabular-nums">
                    {new Date(item.createdAt).toLocaleString("id-ID")}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
