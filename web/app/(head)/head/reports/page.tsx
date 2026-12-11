"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch, ApiError } from "../../../../lib/api";
import { Button, Card, ErrorState, LoadingState, NoticeBanner, PageTitle, inputClass } from "../../../../components/ui";

type Report = {
  volume: { month: string; total: number }[];
  recurring: { name: string; total: number }[];
  csatTrend: { month: string; score: number }[];
};

export default function ReportsPage() {
  const [data, setData] = useState<Report | null>(null);
  const [period, setPeriod] = useState("12m");
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    void apiFetch<{ data: Report }>(`/api/head/reports?period=${period}`)
      .then((result) => setData(result.data))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Laporan belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, [period]);

  async function downloadReport() {
    setDownloading(true);
    setError("");
    try {
      const response = await fetch(`/api/head/reports/pdf?period=${encodeURIComponent(period)}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Gagal mengunduh laporan.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `laporan-helpdesk-${period}.html`;
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice("Laporan siap cetak berhasil diunduh.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Laporan belum dapat diunduh.");
    } finally {
      setDownloading(false);
    }
  }

  if (loading) return <Card><LoadingState rows={4} /></Card>;

  return (
    <div>
      <PageTitle
        eyebrow="Analitik Manajemen"
        title="Laporan Operasional"
        description="Analisis tren volume tiket, kategori kendala berulang, dan kepuasan pengguna."
        action={
          <Button variant="secondary" loading={downloading} onClick={() => void downloadReport()}>
            <Download size={16} />
            Unduh Laporan
          </Button>
        }
      />

      {error && (
        <div className="mb-5">
          <ErrorState message={error} />
        </div>
      )}
      {notice && (
        <div className="mb-5">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}

      {data && (
        <>
          <div className="mb-5 flex items-center gap-3">
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              className={`${inputClass} max-w-xs`}
              aria-label="Pilih periode laporan"
            >
              <option value="3m">3 bulan terakhir</option>
              <option value="6m">6 bulan terakhir</option>
              <option value="12m">12 bulan terakhir</option>
            </select>
          </div>

          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-900">Volume Tiket Bulanan</h2>
            <div className="mt-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.volume}>
                  <CartesianGrid vertical={false} stroke="#e7e5e4" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="total" name="Total Tiket" stroke="#6B2D26" fill="#F3E5E1" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-base font-bold text-slate-900">Distribusi Masalah per Kategori</h2>
              <div className="mt-4 divide-y divide-slate-100">
                {data.recurring.map((item) => (
                  <div key={item.name} className="flex items-center justify-between py-3 text-sm">
                    <span className="font-medium text-slate-700">{item.name}</span>
                    <span className="font-bold text-slate-950 tabular-nums">{item.total} tiket</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-base font-bold text-slate-900">Tren Skor CSAT</h2>
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.csatTrend}>
                    <CartesianGrid vertical={false} stroke="#e7e5e4" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="score" name="CSAT" stroke="#C96D27" fill="#FEF3C7" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
