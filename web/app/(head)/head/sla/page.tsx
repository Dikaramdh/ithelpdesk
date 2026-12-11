"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Ticket } from "../../../../lib/types";
import { Card, EmptyState, ErrorState, LoadingState, PageTitle, StatusBadge } from "../../../../components/ui";

type SlaData = {
  byPriority: { priority: string; targetMinutes: number; actualMinutes: number; compliance: number }[];
  approaching: Ticket[];
  breached: Ticket[];
};

export default function SlaPage() {
  const [data, setData] = useState<SlaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ data: SlaData }>("/api/head/sla")
      .then((result) => setData(result.data))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Monitoring SLA belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Card><LoadingState rows={4} /></Card>;

  return (
    <div>
      <PageTitle
        eyebrow="Kontrol Kualitas"
        title="Monitoring SLA"
        description="Pantau perbandingan target dan aktual waktu penyelesaian serta tiket berisiko melewati SLA."
      />

      {error ? (
        <ErrorState message={error} />
      ) : (
        data && (
          <>
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Prioritas</th>
                    <th className="px-5 py-3.5">Target SLA</th>
                    <th className="px-5 py-3.5">Aktual Rata-rata</th>
                    <th className="px-5 py-3.5">Kepatuhan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.byPriority.map((row) => (
                    <tr key={row.priority} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <StatusBadge value={row.priority} />
                      </td>
                      <td className="px-5 py-4 text-slate-700 tabular-nums">
                        {Math.round(row.targetMinutes / 60)} jam ({row.targetMinutes} mnt)
                      </td>
                      <td className="px-5 py-4 text-slate-700 tabular-nums">
                        {Math.round(row.actualMinutes / 60)} jam ({row.actualMinutes} mnt)
                      </td>
                      <td
                        className={`px-5 py-4 font-bold tabular-nums ${
                          row.compliance < 90 ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {row.compliance}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <SlaList title="Mendekati Pelanggaran SLA" items={data.approaching} />
              <SlaList title="Sudah Melanggar SLA" items={data.breached} danger />
            </div>
          </>
        )
      )}
    </div>
  );
}

function SlaList({
  title,
  items,
  danger = false,
}: {
  title: string;
  items: Ticket[];
  danger?: boolean;
}) {
  return (
    <Card>
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          {danger && <AlertTriangle size={17} className="text-rose-600" />}
          {title}
        </h2>
      </div>
      {items.length === 0 ? (
        <EmptyState title="Tidak ada tiket" description="Kondisi SLA pada kategori ini aman." />
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((ticket) => (
            <Link
              href={`/head/tickets/${ticket.id}`}
              key={ticket.id}
              className={`flex items-center justify-between gap-3 p-4 transition-colors ${
                danger ? "bg-rose-50/40 hover:bg-rose-50" : "hover:bg-slate-50"
              }`}
            >
              <span className="min-w-0 truncate">
                <span className="mr-2 font-mono text-xs font-semibold text-[#7A332A]">{ticket.ticketNumber}</span>
                <span className="text-sm font-medium text-slate-900">{ticket.title}</span>
              </span>
              <StatusBadge value={ticket.priority} />
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
