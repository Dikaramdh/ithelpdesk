"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, MessageCircle, Paperclip, RotateCcw, Send, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError, uploadTicketAttachment } from "../../../../lib/api";
import type { Ticket } from "../../../../lib/types";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  NoticeBanner,
  PageTitle,
  SlaLabel,
  StatusBadge,
  inputClass,
} from "../../../../components/ui";

const commentSchema = z.object({ body: z.string().trim().min(1, "Komentar tidak boleh kosong").max(2000) });
type CommentForm = z.infer<typeof commentSchema>;

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CommentForm>({ resolver: zodResolver(commentSchema) });

  async function load() {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ data: { ticket: Ticket } }>(`/api/tickets/${id}`);
      setTicket(result.data.ticket);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Detail tiket belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) void load();
  }, [id]);

  async function onComment(values: CommentForm) {
    setSending(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/tickets/${id}/comments`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      reset();
      setNotice("Komentar berhasil dikirim.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Komentar belum dapat dikirim.");
    } finally {
      setSending(false);
    }
  }

  async function action(path: string) {
    setSending(true);
    setError("");
    try {
      await apiFetch(`/api/tickets/${id}/${path}`, { method: "POST" });
      setNotice("Status tiket berhasil diperbarui.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Aksi belum dapat dilakukan.");
    } finally {
      setSending(false);
    }
  }

  async function upload() {
    if (!file) return;
    setSending(true);
    setError("");
    try {
      await uploadTicketAttachment(`/api/tickets/${id}/attachments`, file);
      setFile(null);
      setNotice("Lampiran berhasil ditambahkan.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Lampiran belum dapat ditambahkan.");
    } finally {
      setSending(false);
    }
  }

  if (loading) return <Card><LoadingState rows={5} /></Card>;
  if (error && !ticket) return <ErrorState message={error} retry={load} />;
  if (!ticket) {
    return (
      <Card>
        <EmptyState
          title="Tiket tidak ditemukan"
          description="Tiket mungkin sudah dihapus atau Anda tidak memiliki akses."
        />
      </Card>
    );
  }

  return (
    <div>
      <Link
        href="/tickets"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-[#6B2D26]"
      >
        <ArrowLeft size={14} />
        Kembali ke Tiket Saya
      </Link>

      <PageTitle
        eyebrow={ticket.ticketNumber}
        title={ticket.title}
        description={`Dibuat ${new Date(ticket.createdAt).toLocaleString("id-ID")} · ${ticket.category.name}`}
        action={
          <div className="flex flex-wrap gap-2">
            {ticket.status === "RESOLVED" && (
              <>
                <Button variant="secondary" loading={sending} onClick={() => action("reopen")}>
                  <RotateCcw size={15} />
                  Buka Kembali
                </Button>
                <Button loading={sending} onClick={() => action("confirm-resolved")}>
                  <CheckCircle2 size={15} />
                  Konfirmasi Selesai
                </Button>
              </>
            )}
            {ticket.status === "IN_PROGRESS" && (
              <Button loading={sending} onClick={() => action("confirm-resolved")}>
                <CheckCircle2 size={15} />
                Konfirmasi Selesai
              </Button>
            )}
          </div>
        }
      />

      {error && <div className="mb-5"><ErrorState message={error} /></div>}
      {notice && <div className="mb-5"><NoticeBanner message={notice} onClose={() => setNotice("")} /></div>}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge value={ticket.status} />
              <StatusBadge value={ticket.priority} />
              <span className="text-xs text-slate-500">{ticket.category.name}</span>
            </div>
            <h2 className="mt-5 text-sm font-bold text-slate-950">Deskripsi Kendala</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {ticket.description}
            </p>
            <div className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
              <Info label="Teknisi" value={ticket.assignee?.name ?? "Belum ditugaskan"} />
              <Info label="Kategori" value={ticket.category.name} />
              <Info label="Pembaruan Terakhir" value={new Date(ticket.updatedAt).toLocaleDateString("id-ID")} />
            </div>
          </Card>

          <Card>
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
                <Clock3 size={16} className="text-[#7A332A]" />
                Timeline Aktivitas
              </h2>
            </div>
            {ticket.histories?.length ? (
              <div className="divide-y divide-slate-100 px-6">
                {ticket.histories.map((item) => (
                  <div key={item.id} className="py-4">
                    <p className="text-sm font-medium text-slate-900">
                      {item.description ?? item.action.replaceAll("_", " ")}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {item.actor?.name ?? "Sistem"} · {new Date(item.createdAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="Belum ada riwayat" description="Aktivitas tiket akan tampil di sini." />
            )}
          </Card>

          <Card>
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
                <MessageCircle size={16} className="text-[#7A332A]" />
                Percakapan &amp; Pembaruan
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {ticket.comments?.length ? (
                ticket.comments.map((comment) => (
                  <div key={comment.id} className="px-6 py-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">{comment.author?.name ?? "Pengguna"}</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {new Date(comment.createdAt).toLocaleString("id-ID")}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{comment.body}</p>
                  </div>
                ))
              ) : (
                <EmptyState title="Belum ada komentar" description="Mulai percakapan dengan teknisi IT Support." />
              )}
            </div>
            <form onSubmit={handleSubmit(onComment)} className="border-t border-slate-200 p-6">
              <Field label="Tulis komentar" error={errors.body?.message}>
                <textarea
                  {...register("body")}
                  rows={3}
                  className={`${inputClass} resize-none`}
                  placeholder="Tulis informasi tambahan untuk teknisi..."
                />
              </Field>
              <div className="mt-3 flex justify-end">
                <Button type="submit" loading={sending}>
                  <Send size={15} />
                  Kirim Komentar
                </Button>
              </div>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="text-sm font-bold text-slate-950">Target SLA</h2>
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Status Batas Penyelesaian</p>
              <div className="mt-2">
                <SlaLabel dueAt={ticket.sla?.resolutionDueAt} status={ticket.status} />
              </div>
              {ticket.sla?.resolutionDueAt && (
                <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
                  {new Date(ticket.sla.resolutionDueAt).toLocaleString("id-ID")}
                </p>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-bold text-slate-950">Lampiran</h2>
            {ticket.attachments?.length ? (
              <div className="mt-3 space-y-2.5">
                {ticket.attachments.map((attachment) => (
                  <div key={attachment.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    {attachment.mimeType.startsWith("image/") && attachment.url && (
                      <img
                        src={attachment.url}
                        alt={attachment.fileName}
                        referrerPolicy="no-referrer"
                        className="mb-2 max-h-40 w-full rounded object-cover"
                      />
                    )}
                    <a
                      href={attachment.url ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 text-xs font-semibold text-[#7A332A] hover:underline"
                    >
                      <Paperclip size={14} />
                      <span className="truncate">{attachment.fileName}</span>
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">Belum ada lampiran terunggah.</p>
            )}
            <div className="mt-4 border-t border-slate-200 pt-4">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-stone-300 px-3 py-2.5 text-xs font-semibold text-stone-600 hover:border-[#6B2D26] hover:text-[#6B2D26]">
                <Upload size={15} />
                <span className="truncate">{file?.name ?? "Tambah lampiran"}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx"
                  className="hidden"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </label>
              {file && (
                <Button className="mt-2 w-full" loading={sending} onClick={upload}>
                  Unggah Lampiran
                </Button>
              )}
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
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}
