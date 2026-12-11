"use client";

import Link from "next/link";
import { ArrowDownUp, Download, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Category, Ticket, User } from "../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingState, NoticeBanner, PageTitle, SlaLabel, StatusBadge, inputClass } from "../../../../components/ui";

export default function AllTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [technicians, setTechnicians] = useState<User[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [technician, setTechnician] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sortDesc, setSortDesc] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [assignee, setAssignee] = useState("");
  const [assigning, setAssigning] = useState(false);

  async function load() {
    setError("");
    try {
      const [t, c, u] = await Promise.all([
        apiFetch<{ data: { tickets: Ticket[] } }>("/api/head/tickets"),
        apiFetch<{ data: { categories: Category[] } }>("/api/ticket-categories"),
        apiFetch<{ data: { users: User[] } }>("/api/head/technicians"),
      ]);
      setTickets(t.data.tickets);
      setCategories(c.data.categories);
      setTechnicians(u.data.users);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Semua tiket belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    void load();
  }, []);

  const filtered = useMemo(
    () =>
      tickets
        .filter(
          (ticket) =>
            `${ticket.ticketNumber} ${ticket.title}`.toLowerCase().includes(query.toLowerCase()) &&
            (!status || ticket.status === status) &&
            (!priority || ticket.priority === priority) &&
            (!category || ticket.category.id === category) &&
            (!technician || ticket.assignee?.id === technician) &&
            (!from || ticket.createdAt >= from) &&
            (!to || ticket.createdAt <= `${to}T23:59:59`),
        )
        .sort((a, b) =>
          sortDesc
            ? +new Date(b.createdAt) - +new Date(a.createdAt)
            : +new Date(a.createdAt) - +new Date(b.createdAt),
        ),
    [tickets, query, status, priority, category, technician, from, to, sortDesc],
  );

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function exportCsv() {
    const header = "Nomor,Judul,Pelapor,Kategori,Prioritas,Status,Teknisi,Tanggal\n";
    const csv =
      header +
      filtered
        .map((ticket) =>
          [
            ticket.ticketNumber,
            ticket.title,
            ticket.requester?.name ?? "",
            ticket.category.name,
            ticket.priority,
            ticket.status,
            ticket.assignee?.name ?? "",
            ticket.createdAt,
          ]
            .map((value) => `"${String(value).replaceAll('"', '""')}"`)
            .join(","),
        )
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "semua-tiket-jsn.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function bulkAssign() {
    if (!assignee || selected.length === 0) return;
    setAssigning(true);
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/head/tickets/bulk-assign", {
        method: "POST",
        body: JSON.stringify({ ticketIds: selected, assigneeId: assignee }),
      });
      setNotice(`${selected.length} tiket berhasil ditugaskan ulang.`);
      setSelected([]);
      setAssignee("");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Penugasan massal gagal.");
    } finally {
      setAssigning(false);
    }
  }

  return (
    <div>
      <PageTitle
        eyebrow="Kontrol Operasional"
        title="Semua Tiket"
        description="Lihat, saring, ekspor CSV, dan lakukan penugasan ulang massal seluruh tiket."
        action={
          <Button variant="secondary" onClick={exportCsv}>
            <Download size={16} />
            Ekspor CSV
          </Button>
        }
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
        <div className="grid gap-3 border-b border-slate-100 p-4 md:grid-cols-3 xl:grid-cols-6">
          <div className="relative xl:col-span-2">
            <Search size={17} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} pl-10`}
              placeholder="Cari nomor atau judul tiket..."
            />
          </div>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass}>
            <option value="">Semua Status</option>
            <option value="OPEN">Terbuka</option>
            <option value="IN_PROGRESS">Diproses</option>
            <option value="PENDING">Menunggu</option>
            <option value="RESOLVED">Selesai</option>
            <option value="CLOSED">Ditutup</option>
          </select>
          <select value={priority} onChange={(event) => setPriority(event.target.value)} className={inputClass}>
            <option value="">Semua Prioritas</option>
            <option value="CRITICAL">Kritis</option>
            <option value="HIGH">Tinggi</option>
            <option value="MEDIUM">Sedang</option>
            <option value="LOW">Rendah</option>
          </select>
          <select value={category} onChange={(event) => setCategory(event.target.value)} className={inputClass}>
            <option value="">Semua Kategori</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select value={technician} onChange={(event) => setTechnician(event.target.value)} className={inputClass}>
            <option value="">Semua Teknisi</option>
            {technicians.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2 md:col-span-2 xl:col-span-2">
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className={inputClass} aria-label="Tanggal mulai" />
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className={inputClass} aria-label="Tanggal akhir" />
          </div>
        </div>

        {selected.length > 0 && (
          <div className="flex flex-col gap-3 border-b border-[#E8CFC9] bg-[#FBF4F2] p-4 sm:flex-row sm:items-center">
            <span className="text-sm font-semibold text-[#54211B] tabular-nums">
              {selected.length} tiket dipilih
            </span>
            <select
              value={assignee}
              onChange={(event) => setAssignee(event.target.value)}
              className={`${inputClass} sm:w-64`}
            >
              <option value="">Pilih teknisi tujuan</option>
              {technicians.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <Button onClick={() => void bulkAssign()} loading={assigning} disabled={!assignee}>
              Tugaskan Ulang
            </Button>
          </div>
        )}

        {loading ? (
          <LoadingState rows={5} />
        ) : filtered.length === 0 ? (
          <EmptyState title="Tiket tidak ditemukan" description="Sesuaikan filter untuk melihat data lainnya." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1060px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={selected.length === filtered.length && filtered.length > 0}
                      onChange={() =>
                        setSelected(selected.length === filtered.length ? [] : filtered.map((item) => item.id))
                      }
                    />
                  </th>
                  <th className="px-4 py-3.5">Nomor</th>
                  <th className="px-4 py-3.5">Judul</th>
                  <th className="px-4 py-3.5">Pelapor</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Prioritas</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Teknisi</th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => setSortDesc(!sortDesc)}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Tanggal
                      <ArrowDownUp size={13} />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Batas SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((ticket) => (
                  <tr key={ticket.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-4">
                      <input
                        type="checkbox"
                        checked={selected.includes(ticket.id)}
                        onChange={() => toggle(ticket.id)}
                      />
                    </td>
                    <td className="px-4 py-4">
                      <Link
                        href={`/head/tickets/${ticket.id}`}
                        className="font-mono text-xs font-semibold text-[#7A332A] hover:underline"
                      >
                        {ticket.ticketNumber}
                      </Link>
                    </td>
                    <td className="max-w-56 truncate px-4 py-4 font-semibold text-slate-900">
                      {ticket.title}
                    </td>
                    <td className="px-4 py-4 text-slate-700">{ticket.requester?.name ?? "-"}</td>
                    <td className="px-4 py-4 text-slate-600">{ticket.category.name}</td>
                    <td className="px-4 py-4">
                      <StatusBadge value={ticket.priority} />
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge value={ticket.status} />
                    </td>
                    <td className="px-4 py-4 text-slate-700">
                      {ticket.assignee?.name ?? <span className="text-slate-400">Belum ditugaskan</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-slate-500 tabular-nums">
                      {new Date(ticket.createdAt).toLocaleDateString("id-ID")}
                    </td>
                    <td className="px-4 py-4">
                      <SlaLabel dueAt={ticket.sla?.resolutionDueAt} status={ticket.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
