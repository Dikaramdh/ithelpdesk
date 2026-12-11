"use client";

import Link from "next/link";
import { Clock3, Inbox, TicketCheck, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Ticket, User, WorkloadPoint } from "../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageTitle, SlaLabel, StatusBadge } from "../../../../components/ui";

type DashboardData = {
  stats: { newQueue: number; mine: number; nearSla: number; completedToday: number };
  priorityTickets: Ticket[];
  workload: WorkloadPoint[];
};

export default function SupportDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<{ data: DashboardData }>("/api/support/dashboard"),
      apiFetch<{ data: { user: User } }>("/api/auth/me"),
    ])
      .then(([dashboard, me]) => {
        setData(dashboard.data);
        setUser(me.data.user);
      })
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Dashboard belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Card><LoadingState rows={5} /></Card>;

  return (
    <div>
      <PageTitle
        eyebrow="Workspace Teknisi"
        title={`Halo, ${user?.name ?? "IT Support"}`}
        description="Ringkasan antrean tiket masuk, beban kerja aktif, dan prioritas batas SLA hari ini."
        action={
          <Link href="/support/queue">
            <Button>Lihat Antrean Tiket</Button>
          </Link>
        }
      />

      {error ? (
        <ErrorState message={error} />
      ) : (
        data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Metric icon={Inbox} label="Tiket Baru di Antrean" value={data.stats.newQueue} tone="mahogany" />
              <Metric icon={UserRound} label="Sedang Saya Tangani" value={data.stats.mine} tone="ochre" />
              <Metric icon={Clock3} label="Mendekati Batas SLA" value={data.stats.nearSla} tone="amber" />
              <Metric icon={TicketCheck} label="Selesai Hari Ini" value={data.stats.completedToday} tone="emerald" />
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
              <Card>
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Tiket Prioritas Hari Ini</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Diurutkan berdasarkan sisa batas SLA tersingkat</p>
                  </div>
                  <Link href="/support/tickets" className="text-sm font-semibold text-[#7A332A] hover:underline">
                    Lihat semua
                  </Link>
                </div>
                {data.priorityTickets.length === 0 ? (
                  <EmptyState title="Tidak ada tiket prioritas" description="Antrean Anda sedang terkendali." />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.priorityTickets.map((ticket) => (
                      <Link
                        href={`/support/tickets/${ticket.id}`}
                        key={ticket.id}
                        className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50/80"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-[#7A332A]">{ticket.ticketNumber}</p>
                          <p className="mt-1 truncate text-sm font-semibold text-slate-900">{ticket.title}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {ticket.requester?.name ?? "Pelapor"} · {ticket.category.name}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <StatusBadge value={ticket.priority} />
                          <SlaLabel dueAt={ticket.sla?.resolutionDueAt} status={ticket.status} />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <div className="mb-5">
                  <h2 className="text-base font-bold text-slate-900">Beban Kerja 7 Hari</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Jumlah tiket diselesaikan per hari</p>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.workload}>
                      <CartesianGrid vertical={false} stroke="#e7e5e4" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                      <Tooltip />
                      <Bar dataKey="completed" name="Selesai" fill="#6B2D26" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Inbox;
  label: string;
  value: number;
  tone: "mahogany" | "ochre" | "amber" | "emerald";
}) {
  const colors = {
    mahogany: "border-[#E8CFC9] bg-[#FBF4F2] text-[#6B2D26]",
    ochre: "border-orange-200 bg-orange-50 text-[#B45309]",
    amber: "border-amber-100 bg-amber-50 text-amber-700",
    emerald: "border-emerald-100 bg-emerald-50 text-emerald-700",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950 tabular-nums">{value}</p>
        </div>
        <span className={`rounded-xl border p-2.5 ${colors[tone]}`}>
          <Icon size={20} />
        </span>
      </div>
    </Card>
  );
}
