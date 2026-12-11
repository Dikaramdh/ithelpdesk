"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownUp, ChevronLeft, ChevronRight, FilePlus2, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, ApiError } from "../../../lib/api";
import type { Category, Ticket } from "../../../lib/types";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageTitle,
  StatusBadge,
  inputClass,
} from "../../../components/ui";

export default function TicketsPage() {
  const router = useRouter();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [ticketResult, categoryResult] = await Promise.all([
        apiFetch<{ data: { tickets: Ticket[] } }>("/api/tickets?mine=true"),
        apiFetch<{ data: { categories: Category[] } }>("/api/ticket-categories"),
      ]);
      setTickets(ticketResult.data.tickets);
      setCategories(categoryResult.data.categories);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Tiket belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initialQuery = new URLSearchParams(window.location.search).get("q") ?? "";
    if (initialQuery) setQuery(initialQuery);
    void load();
  }, []);

  const filtered = useMemo(
    () =>
      tickets
        .filter(
          (ticket) =>
            `${ticket.ticketNumber} ${ticket.title}`.toLowerCase().includes(query.toLowerCase()) &&
            (!status || ticket.status === status) &&
            (!category || ticket.category.id === category),
        )
        .sort((a, b) =>
          sort === "newest"
            ? +new Date(b.createdAt) - +new Date(a.createdAt)
            : +new Date(a.createdAt) - +new Date(b.createdAt),
        ),
    [tickets, query, status, category, sort],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div>
      <PageTitle
        eyebrow="Layanan Saya"
        title="Tiket Saya"
        description="Daftar seluruh permintaan bantuan IT yang pernah Anda buat."
        action={
          <Link href="/tickets/new">
            <Button>
              <FilePlus2 size={16} />
              Buat Tiket Baru
            </Button>
          </Link>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-3 text-slate-400" />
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
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className={`${inputClass} lg:w-44`}
          >
            <option value="">Semua status</option>
            <option value="OPEN">Terbuka</option>
            <option value="IN_PROGRESS">Diproses</option>
            <option value="PENDING">Menunggu</option>
            <option value="RESOLVED">Selesai</option>
            <option value="CLOSED">Ditutup</option>
          </select>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
            className={`${inputClass} lg:w-48`}
          >
            <option value="">Semua kategori</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setSort(sort === "newest" ? "oldest" : "newest")}
          >
            <ArrowDownUp size={15} />
            {sort === "newest" ? "Terbaru" : "Terlama"}
          </Button>
        </div>

        {error ? (
          <div className="p-5">
            <ErrorState message={error} retry={load} />
          </div>
        ) : loading ? (
          <LoadingState rows={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="Tiket tidak ditemukan"
            description="Coba ubah kata pencarian atau filter status yang dipilih."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Nomor</th>
                    <th className="px-5 py-3">Judul</th>
                    <th className="px-5 py-3">Kategori</th>
                    <th className="px-5 py-3">Prioritas</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Teknisi</th>
                    <th className="px-5 py-3 text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((ticket) => (
                    <tr
                      key={ticket.id}
                      onClick={() => router.push(`/tickets/${ticket.id}`)}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#7A332A]">
                        {ticket.ticketNumber}
                      </td>
                      <td className="max-w-[280px] truncate px-5 py-3.5 font-medium text-slate-900">
                        {ticket.title}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{ticket.category.name}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge value={ticket.priority} />
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge value={ticket.status} />
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {ticket.assignee?.name ?? "Belum ditugaskan"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {new Date(ticket.createdAt).toLocaleDateString("id-ID")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3.5 text-xs text-slate-500">
              <span className="tabular-nums">
                Menampilkan {rows.length} dari {filtered.length} tiket
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((value) => value - 1)}
                  className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="font-mono font-semibold text-slate-700 tabular-nums">
                  {page} / {totalPages}
                </span>
                <button
                  disabled={page === totalPages}
                  onClick={() => setPage((value) => value + 1)}
                  className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
