"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch, ApiError } from "../../../../lib/api";
import { Card, ErrorState, LoadingState, PageTitle } from "../../../../components/ui";

type TeamMember = {
  name: string;
  handled: number;
  completed: number;
  averageResolutionMinutes: number;
  slaCompliance: number;
  csat: number;
};

export default function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ data: { technicians: TeamMember[] } }>("/api/head/team/performance")
      .then((result) => setMembers(result.data.technicians))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Kinerja tim belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Card><LoadingState rows={4} /></Card>;

  return (
    <div>
      <PageTitle
        eyebrow="Kinerja Tim"
        title="Kinerja Tim IT Support"
        description="Bandingkan jumlah tiket ditangani, penyelesaian, kepatuhan SLA, dan rating CSAT setiap teknisi."
      />

      {error ? (
        <ErrorState message={error} />
      ) : (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Teknisi</th>
                  <th className="px-5 py-3.5">Ditangani</th>
                  <th className="px-5 py-3.5">Selesai</th>
                  <th className="px-5 py-3.5">Rata-rata Selesai</th>
                  <th className="px-5 py-3.5">Kepatuhan SLA</th>
                  <th className="px-5 py-3.5">CSAT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => (
                  <tr key={member.name} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-semibold text-slate-900">{member.name}</td>
                    <td className="px-5 py-4 text-slate-700 tabular-nums">{member.handled}</td>
                    <td className="px-5 py-4 text-slate-700 tabular-nums">{member.completed}</td>
                    <td className="px-5 py-4 text-slate-700 tabular-nums">
                      {Math.max(1, Math.round(member.averageResolutionMinutes / 60))} jam
                    </td>
                    <td
                      className={`px-5 py-4 font-bold tabular-nums ${
                        member.slaCompliance < 90 ? "text-rose-600" : "text-emerald-700"
                      }`}
                    >
                      {member.slaCompliance}%
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-800 tabular-nums">
                      {member.csat.toFixed(1)} / 5
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card className="mt-6 p-5">
            <h2 className="text-base font-bold text-slate-900">Perbandingan Tiket Selesai</h2>
            <div className="mt-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={members}>
                  <CartesianGrid vertical={false} stroke="#e7e5e4" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Bar dataKey="completed" name="Tiket Selesai" fill="#6B2D26" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
