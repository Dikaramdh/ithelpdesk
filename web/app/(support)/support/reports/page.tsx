"use client";

import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { WorkloadPoint } from "../../../../lib/types";
import { Card, ErrorState, LoadingState, PageTitle } from "../../../../components/ui";

type ReportData = {
  completed: number;
  averageResolutionMinutes: number;
  slaCompliance: number;
  csat: number;
  performance: WorkloadPoint[];
};

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ data: ReportData }>("/api/support/reports/me")
      .then((result) => setData(result.data))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Laporan belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Card><LoadingState rows={4} /></Card>;

  return (
    <div>
      <PageTitle
        eyebrow="Performa Pribadi"
        title="Laporan Saya"
        description="Pantau kecepatan penyelesaian, kepatuhan SLA, dan kepuasan pengguna terhadap layanan Anda."
      />

      {error ? (
        <ErrorState message={error} />
      ) : (
        data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Tiket selesai" value={String(data.completed)} />
              <Stat
                label="Rata-rata penyelesaian"
                value={`${Math.max(1, Math.round(data.averageResolutionMinutes / 60))} jam`}
              />
              <Stat label="Kepatuhan SLA" value={`${data.slaCompliance}%`} />
              <Stat label="Rating CSAT" value={`${data.csat.toFixed(1)} / 5`} />
            </div>

            <Card className="mt-6 p-5">
              <h2 className="text-base font-bold text-slate-900">Grafik Kinerja 7 Hari Terakhir</h2>
              <p className="mt-0.5 text-xs text-slate-500">Jumlah tiket diselesaikan per hari</p>
              <div className="mt-5 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.performance}>
                    <CartesianGrid vertical={false} stroke="#e7e5e4" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="completed" name="Selesai" stroke="#6B2D26" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </>
        )
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-[#6B2D26] tabular-nums">{value}</p>
    </Card>
  );
}
