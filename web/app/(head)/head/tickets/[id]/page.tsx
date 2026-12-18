"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileText, MessageSquare, Paperclip, ShieldAlert } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../../lib/api";
import type { Ticket, User } from "../../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle, SlaLabel, StatusBadge } from "../../../../../components/ui";

const directionSchema = z.object({ instruction: z.string().trim().min(5, "Arahan minimal 5 karakter") });
const assignmentSchema = z.object({
  target: z.string().min(1, "Pilih teknisi"),
  note: z.string().trim().min(5, "Catatan minimal 5 karakter"),
});
type Direction = z.infer<typeof directionSchema>;
type Assignment = z.infer<typeof assignmentSchema>;

export default function HeadTicketDetail() {
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const direction = useForm<Direction>({ resolver: zodResolver(directionSchema) });
  const assignment = useForm<Assignment>({ resolver: zodResolver(assignmentSchema) });

  async function load() {
    try {
      const [t, u] = await Promise.all([
        apiFetch<{ data: { ticket: Ticket } }>(`/api/head/tickets/${id}`),
        apiFetch<{ data: { users: User[] } }>("/api/head/technicians"),
      ]);
      setTicket(t.data.ticket);
      setUsers(u.data.users);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Detail tiket belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [id]);

  async function post(path: string, body?: unknown, successText = "Keputusan berhasil disimpan.") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/head/tickets/${ticket?.id ?? id}/${path}`, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      });
      setNotice(successText);
      await load();
      return true;
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Aksi belum dapat disimpan.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Card><LoadingState rows={5} /></Card>;
  if (!ticket) return <ErrorState message={error || "Tiket tidak ditemukan."} retry={() => void load()} />;

  return (
    <div>
      <Link
        href="/head/tickets"
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-stone-500 transition-colors hover:text-[#6B2D26]"
      >
        <ArrowLeft size={16} />
        Kembali ke Semua Tiket
      </Link>
      <PageTitle
        eyebrow={ticket.ticketNumber}
        title={ticket.title}
        description={`Pelapor: ${ticket.requester?.name ?? "-"} · Dibuat ${new Date(ticket.createdAt).toLocaleString("id-ID")}`}
      />

      {error && (
        <div className="mb-4">
          <ErrorState message={error} />
        </div>
      )}
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={ticket.status} />
              <StatusBadge value={ticket.priority} />
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {ticket.category.name}
              </span>
            </div>
            <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-slate-700">{ticket.description}</p>
            <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
              <Info label="Pelapor" value={ticket.requester?.name ?? "-"} />
              <Info label="Teknisi" value={ticket.assignee?.name ?? "Belum ditugaskan"} />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Batas SLA</p>
                <div className="mt-1">
                  <SlaLabel dueAt={ticket.sla?.resolutionDueAt} status={ticket.status} />
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <MessageSquare size={18} className="text-[#7A332A]" />
                Riwayat Penanganan
              </h2>
            </div>
            <div className="space-y-5 p-6">
              {ticket.histories?.length ? (
                ticket.histories.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#6B2D26] ring-4 ring-[#FBF4F2]" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {item.description ?? item.action.replaceAll("_", " ")}
                      </p>
                      <p className="mt-1 text-xs text-slate-400 tabular-nums">
                        {item.actor?.name ?? "Sistem"} · {new Date(item.createdAt).toLocaleString("id-ID")}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState title="Belum ada riwayat" description="Riwayat keputusan akan muncul di sini." />
              )}
            </div>
          </Card>

          {ticket.attachments && ticket.attachments.length > 0 && (
            <Card className="p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Paperclip size={18} />
                Lampiran ({ticket.attachments.length})
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {ticket.attachments.map((item) => {
                  const isImage = item.mimeType?.startsWith("image/") && item.url;
                  return (
                    <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                      {isImage && (
                        <a href={item.url} target="_blank" rel="noreferrer" className="mb-2 block overflow-hidden rounded border border-slate-100">
                          <img src={item.url} alt={item.fileName} className="h-32 w-full object-cover" />
                        </a>
                      )}
                      <a href={item.url ?? "#"} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-semibold text-[#7A332A] hover:underline">
                        <FileText size={14} />
                        <span className="truncate">{item.fileName}</span>
                      </a>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldAlert size={18} className="text-[#7A332A]" />
              Keputusan Operasional
            </h2>
            <form
              onSubmit={direction.handleSubmit(async (values) => {
                const ok = await post("direction", values, "Arahan operasional disimpan.");
                if (ok) direction.reset({ instruction: "" });
              })}
              className="mt-4 space-y-3"
            >
              <Field label="Berikan arahan" error={direction.formState.errors.instruction?.message}>
                <textarea
                  {...direction.register("instruction")}
                  rows={3}
                  className={inputClass}
                  placeholder="Arahan untuk teknisi..."
                />
              </Field>
              <Button type="submit" loading={busy}>
                Simpan Arahan
              </Button>
            </form>

            <form
              onSubmit={assignment.handleSubmit(async (values) => {
                const ok = await post("assign", values, "Tiket berhasil ditugaskan.");
                if (ok) assignment.reset({ target: "", note: "" });
              })}
              className="mt-5 space-y-3 border-t border-slate-100 pt-5"
            >
              <Field label="Tugaskan ke spesialis / teknisi" error={assignment.formState.errors.target?.message}>
                <select {...assignment.register("target")} className={inputClass}>
                  <option value="">Pilih teknisi</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Catatan penugasan" error={assignment.formState.errors.note?.message}>
                <input {...assignment.register("note")} className={inputClass} placeholder="Alasan pemindahan" />
              </Field>
              <Button type="submit" variant="secondary" loading={busy}>
                Tugaskan
              </Button>
            </form>

            <div className="mt-5 grid gap-2 border-t border-slate-100 pt-5">
              <Button
                variant="secondary"
                loading={busy}
                onClick={() => void post("assign-vendor", { note: "Ditugaskan ke vendor eksternal" }, "Tiket dialihkan ke vendor.")}
              >
                Tugaskan ke Vendor
              </Button>
              <Button
                variant="secondary"
                loading={busy}
                onClick={() => void post("take-over", undefined, "Tiket diambil alih oleh Head IT.")}
              >
                <CheckCircle2 size={16} />
                Ambil Alih Sendiri
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-900">Persetujuan Status</h2>
            <div className="mt-4 grid gap-2">
              <Button loading={busy} onClick={() => void post("approve", undefined, "Keputusan disetujui.")}>
                Setujui Keputusan
              </Button>
              <Button
                variant="danger"
                loading={busy}
                onClick={() =>
                  void post("reject", { note: "Keputusan perlu ditinjau ulang" }, "Keputusan ditolak.")
                }
              >
                Tolak Keputusan
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}
