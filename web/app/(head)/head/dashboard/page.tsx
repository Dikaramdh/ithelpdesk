"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, FileWarning, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Ticket as TicketType } from "../../../../lib/types";
import { Card, ErrorState, LoadingState, PageTitle, StatusBadge } from "../../../../components/ui";

type ExecutiveData = {
  stats: { total: number; open: number; slaCompliance: number; csat: number; averageResolutionMinutes: number };
  ticketTrend: { date: string; total: number }[];
  byCategory: { name: string; total: number }[];
  byTechnician: { name: string; total: number }[];
  attention: { escalations: TicketType[]; breached: TicketType[]; approvals: { id: string; title: string }[] };
};

const colors = ["#6B2D26", "#C96D27", "#B91C1C", "#8C5230", "#57534E"];

export default function HeadDashboard() {
  const [data, setData] = useState<ExecutiveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ data: ExecutiveData }>("/api/head/dashboard")
      .then((result) => setData(result.data))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Dashboard eksekutif belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Card><LoadingState rows={5} /></Card>;

  return (
    <div>
      <PageTitle
        eyebrow="Ringkasan Eksekutif"
        title="Dashboard Eksekutif"
        description="Pantau kesehatan layanan helpdesk, kepatuhan SLA, distribusi beban tim IT, dan item eskalasi kritis."
      />

      {error ? (
        <ErrorState message={error} />
      ) : (
        data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <Metric label="Total Tiket" value={data.stats.total} icon={Ticket} />
              <Metric label="Tiket Terbuka" value={data.stats.open} icon={Clock3} />
              <Metric label="Kepatuhan SLA" value={`${data.stats.slaCompliance}%`} icon={CheckCircle2} />
              <Metric label="CSAT" value={`${data.stats.csat.toFixed(1)} / 5`} icon={CheckCircle2} />
              <Metric
                label="Rata-rata Selesai"
                value={`${Math.max(1, Math.round(data.stats.averageResolutionMinutes / 60))} jam`}
                icon={Clock3}
              />
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <ChartCard title="Tren Tiket 30 Hari">
                <ResponsiveContainer width="100%" height={270}>
                  <LineChart data={data.ticketTrend}>
                    <CartesianGrid vertical={false} stroke="#e7e5e4" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="total" name="Tiket" stroke="#6B2D26" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Tiket Berdasarkan Kategori">
                <ResponsiveContainer width="100%" height={270}>
                  <PieChart>
                    <Pie
                      data={data.byCategory}
                      dataKey="total"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={92}
                      paddingAngle={3}
                    >
                      {data.byCategory.map((_, index) => (
                        <Cell key={index} fill={colors[index % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <ChartCard title="Tiket Berdasarkan Teknisi">
                <ResponsiveContainer width="100%" height={270}>
                  <BarChart data={data.byTechnician}>
                    <CartesianGrid vertical={false} stroke="#e7e5e4" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Bar dataKey="total" name="Tiket" fill="#6B2D26" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <Card>
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 className="text-base font-bold text-slate-900">Perlu Perhatian</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Item operasional yang membutuhkan keputusan cepat</p>
                </div>
                <Attention title="Eskalasi Aktif" icon={AlertTriangle} items={data.attention.escalations} href="/head/escalations" />
                <Attention title="Melewati Batas SLA" icon={FileWarning} items={data.attention.breached} href="/head/sla" />
                <div className="border-t border-slate-100 p-4">
                  <Link
                    href="/head/approvals"
                    className="flex items-center justify-between text-sm font-semibold text-[#7A332A] hover:underline tabular-nums"
                  >
                    <span>{data.attention.approvals.length} permintaan persetujuan tertunda</span>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
}

function Metric({ label, value, icon: Icon }: { label: string; value: string | number; icon: typeof Ticket }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">{value}</p>
        </div>
        <span className="rounded-xl border border-[#E8CFC9] bg-[#FBF4F2] p-2.5 text-[#6B2D26]">
          <Icon size={18} />
        </span>
      </div>
    </Card>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-bold text-slate-900">{title}</h2>
      <div className="h-[270px]">{children}</div>
    </Card>
  );
}

function Attention({
  title,
  icon: Icon,
  items,
  href,
}: {
  title: string;
  icon: typeof AlertTriangle;
  items: TicketType[];
  href: string;
}) {
  return (
    <div className="border-t border-slate-100 p-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Icon size={16} className="text-rose-600" />
          {title}
        </span>
        <Link href={href} className="text-xs font-semibold text-[#7A332A] hover:underline">
          Lihat semua
        </Link>
      </div>
      {items.slice(0, 2).map((item) => (
        <Link
          href={`/head/tickets/${item.id}`}
          key={item.id}
          className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-stone-200/80 bg-stone-50/70 p-3 text-sm transition-colors hover:border-[#D9B6AE] hover:bg-[#FBF4F2]/60"
        >
          <span className="truncate font-medium text-stone-800">
            <span className="mr-2 font-mono text-xs font-semibold text-[#7A332A]">{item.ticketNumber}</span>
            {item.title}
          </span>
          <StatusBadge value={item.priority} />
        </Link>
      ))}
      {items.length === 0 && <p className="mt-2 text-xs text-slate-400">Tidak ada item tertunda.</p>}
    </div>
  );
}
