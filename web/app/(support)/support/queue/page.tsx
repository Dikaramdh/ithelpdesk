"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Category, Ticket } from "../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingState, NoticeBanner, PageTitle, SlaLabel, StatusBadge, inputClass } from "../../../../components/ui";

export default function SupportQueue() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [claiming, setClaiming] = useState("");
  const pageSize = 8;

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [ticketResult, categoryResult] = await Promise.all([
        apiFetch<{ data: { tickets: Ticket[] } }>("/api/support/tickets?status=OPEN&unassigned=true"),
        apiFetch<{ data: { categories: Category[] } }>("/api/ticket-categories"),
      ]);
      setTickets(ticketResult.data.tickets);
      setCategories(categoryResult.data.categories);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Antrean belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(
    () =>
      tickets.filter(
        (ticket) =>
          `${ticket.ticketNumber} ${ticket.title}`.toLowerCase().includes(query.toLowerCase()) &&
          (!priority || ticket.priority === priority) &&
          (!category || ticket.category.id === category),
      ),
    [tickets, query, priority, category],
  );
  const total = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function claim(ticket: Ticket) {
    setClaiming(ticket.id);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/support/tickets/${ticket.id}/claim`, { method: "POST" });
      setTickets((current) => current.filter((item) => item.id !== ticket.id));
      setNotice(`Tiket ${ticket.ticketNumber} berhasil diambil dan dipindahkan ke Tiket Saya.`);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Tiket belum dapat diambil.");
    } finally {
      setClaiming("");
    }
  }

  return (
    <div>
      <PageTitle
        eyebrow="Tiket Masuk"
        title="Antrean Tiket"
        description="Ambil tiket baru yang belum ditugaskan agar segera tertangani sesuai target SLA."
      />

      {error && (
        <div className="mb-5">
          <ErrorState message={error} retry={() => void load()} />
        </div>
      )}
      {notice && (
        <div className="mb-5">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}

      <Card>
        <div className="grid gap-3 border-b border-slate-100 p-4 lg:grid-cols-[1fr_200px_220px]">
          <div className="relative">
            <Search size={17} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              className={`${inputClass} pl-10`}
              placeholder="Cari nomor atau judul tiket..."
            />
          </div>
          <select
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="">Semua prioritas</option>
            <option value="CRITICAL">Kritis</option>
            <option value="HIGH">Tinggi</option>
            <option value="MEDIUM">Sedang</option>
            <option value="LOW">Rendah</option>
          </select>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="">Semua kategori</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingState rows={5} />
        ) : rows.length === 0 ? (
          <EmptyState title="Antrean kosong" description="Belum ada tiket baru yang sesuai filter." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Nomor</th>
                    <th className="px-5 py-3.5">Judul</th>
                    <th className="px-5 py-3.5">Pelapor</th>
                    <th className="px-5 py-3.5">Kategori</th>
                    <th className="px-5 py-3.5">Prioritas</th>
                    <th className="px-5 py-3.5">Tanggal</th>
                    <th className="px-5 py-3.5">Batas SLA</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((ticket) => (
                    <tr key={ticket.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <Link
                          href={`/support/tickets/${ticket.id}`}
                          className="font-mono text-xs font-semibold text-[#7A332A] hover:underline"
                        >
                          {ticket.ticketNumber}
                        </Link>
                      </td>
                      <td className="max-w-56 truncate px-5 py-4 font-semibold text-slate-900">
                        {ticket.title}
                      </td>
                      <td className="px-5 py-4 text-slate-700">{ticket.requester?.name ?? "-"}</td>
                      <td className="px-5 py-4 text-slate-600">{ticket.category.name}</td>
                      <td className="px-5 py-4">
                        <StatusBadge value={ticket.priority} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-500 tabular-nums">
                        {new Date(ticket.createdAt).toLocaleDateString("id-ID")}
                      </td>
                      <td className="px-5 py-4">
                        <SlaLabel dueAt={ticket.sla?.resolutionDueAt} status={ticket.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button loading={claiming === ticket.id} onClick={() => void claim(ticket)}>
                          Ambil Tiket
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-sm text-slate-500 tabular-nums">
              <span>{filtered.length} tiket dalam antrean</span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                </button>
                <span>
                  {page} / {total}
                </span>
                <button
                  disabled={page === total}
                  onClick={() => setPage(page + 1)}
                  className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
