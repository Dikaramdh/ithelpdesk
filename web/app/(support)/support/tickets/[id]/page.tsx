"use client";

import Link from "next/link";
import { ArrowLeft, Clock3, FileText, MessageSquare, Paperclip, Send, ShieldAlert, Wrench } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError, uploadTicketAttachment } from "../../../../../lib/api";
import type { Category, Ticket } from "../../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle, SlaLabel, StatusBadge } from "../../../../../components/ui";

const messageSchema = z.object({
  body: z.string().trim().min(1, "Isi catatan wajib diisi").max(3000),
  type: z.enum(["PUBLIC", "INTERNAL"]),
});
const prioritySchema = z.object({
  value: z.string().min(1, "Pilih prioritas"),
  reason: z.string().trim().min(5, "Alasan minimal 5 karakter"),
});
const categorySchema = z.object({
  value: z.string().min(1, "Pilih kategori"),
  reason: z.string().trim().min(5, "Alasan minimal 5 karakter"),
});
const workLogSchema = z.object({
  minutes: z.coerce.number().int().positive("Durasi harus lebih dari 0"),
  description: z.string().trim().min(5, "Deskripsi minimal 5 karakter"),
});
const solutionSchema = z.object({
  solution: z.string().trim().min(10, "Solusi wajib diisi minimal 10 karakter"),
});
const escalationSchema = z.object({
  reason: z.string().trim().min(10, "Alasan eskalasi minimal 10 karakter"),
});

type MessageForm = z.infer<typeof messageSchema>;
type ReasonForm = z.infer<typeof prioritySchema>;
type WorkForm = z.infer<typeof workLogSchema>;
type SolutionForm = z.infer<typeof solutionSchema>;
type EscalationForm = z.infer<typeof escalationSchema>;

const CANNED_REPLIES = [
  {
    label: "Minta detail / screenshot tambahan",
    body: "Halo, kami sedang meninjau kendala Anda. Mohon lampirkan screenshot pesan error atau lokasi unit agar kami dapat mempercepat pengecekan.",
  },
  {
    label: "Jadwalkan pengecekan langsung",
    body: "Teknisi kami akan melakukan pengecekan perangkat langsung ke lokasi unit Anda hari ini. Mohon pastikan perangkat dalam keadaan menyala.",
  },
  {
    label: "Verifikasi solusi setelah perbaikan",
    body: "Perbaikan pada sistem/perangkat sudah kami lakukan. Mohon dicoba kembali dan kabari kami bila kendala masih muncul.",
  },
];

export default function SupportTicketDetail() {
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const messageForm = useForm<MessageForm>({
    resolver: zodResolver(messageSchema),
    defaultValues: { type: "PUBLIC" },
  });
  const priorityForm = useForm<ReasonForm>({ resolver: zodResolver(prioritySchema) });
  const categoryForm = useForm<ReasonForm>({ resolver: zodResolver(categorySchema) });
  const workForm = useForm<WorkForm>({ resolver: zodResolver(workLogSchema) as never });
  const solutionForm = useForm<SolutionForm>({ resolver: zodResolver(solutionSchema) });
  const escalationForm = useForm<EscalationForm>({ resolver: zodResolver(escalationSchema) });

  async function load() {
    try {
      const [ticketResult, categoryResult] = await Promise.all([
        apiFetch<{ data: { ticket: Ticket } }>(`/api/support/tickets/${id}`),
        apiFetch<{ data: { categories: Category[] } }>("/api/ticket-categories"),
      ]);
      setTicket(ticketResult.data.ticket);
      setCategories(categoryResult.data.categories);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Detail tiket belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) void load();
  }, [id]);

  async function post(path: string, body?: unknown, successText = "Perubahan berhasil disimpan.") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/support/tickets/${id}/${path}`, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      });
      setNotice(successText);
      await load();
      return true;
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Perubahan belum dapat disimpan.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitFile() {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await uploadTicketAttachment(`/api/support/tickets/${id}/attachments`, file);
      setFile(null);
      setNotice("Lampiran berhasil ditambahkan.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Lampiran belum dapat diunggah.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Card><LoadingState rows={6} /></Card>;
  if (error && !ticket) return <ErrorState message={error} retry={() => void load()} />;
  if (!ticket) return <EmptyState title="Tiket tidak ditemukan" description="Tiket tidak tersedia atau Anda tidak memiliki akses." />;

  return (
    <div>
      <Link
        href="/support/tickets"
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-stone-500 transition-colors hover:text-[#6B2D26]"
      >
        <ArrowLeft size={16} />
        Kembali ke Tiket Saya
      </Link>
      <PageTitle
        eyebrow={ticket.ticketNumber}
        title={ticket.title}
        description={`Pelapor: ${ticket.requester?.name ?? "-"} · Dibuat ${new Date(ticket.createdAt).toLocaleString("id-ID")}`}
        action={
          !ticket.assignee && ticket.status === "OPEN" ? (
            <Button loading={busy} onClick={() => void post("claim", undefined, "Tiket berhasil diambil.")}>
              Ambil Tiket Ini
            </Button>
          ) : undefined
        }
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
                <Clock3 size={18} className="text-[#7A332A]" />
                Timeline Aktivitas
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
                <p className="text-sm text-slate-500">Belum ada riwayat aktivitas.</p>
              )}
            </div>
          </Card>

          {ticket.workLogs && ticket.workLogs.length > 0 && (
            <Card className="p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Wrench size={18} className="text-[#7A332A]" />
                Catatan Waktu Kerja
              </h2>
              <div className="mt-4 divide-y divide-slate-100">
                {ticket.workLogs.map((log) => (
                  <div key={log.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-800">{log.description}</p>
                      <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                        {log.user?.name ?? "Teknisi"} · {new Date(log.createdAt).toLocaleString("id-ID")}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
                      {log.minutes} mnt
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <MessageSquare size={18} className="text-[#7A332A]" />
              Komentar dan Catatan
            </h2>
            <div className="mt-4 space-y-3">
              {ticket.comments?.length ? (
                ticket.comments.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg border p-3.5 ${
                      item.type === "INTERNAL"
                        ? "border-amber-200 bg-amber-50/60"
                        : "border-slate-200 bg-slate-50/70"
                    }`}
                  >
                    <div className="flex justify-between gap-2 text-xs text-slate-500 tabular-nums">
                      <span className="font-semibold text-slate-800">
                        {item.author?.name ?? "Pengguna"} ·{" "}
                        {item.type === "INTERNAL" ? "Catatan Internal" : "Balasan Publik"}
                      </span>
                      <span>{new Date(item.createdAt).toLocaleString("id-ID")}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.body}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">Belum ada komentar atau catatan internal.</p>
              )}
            </div>

            <form
              onSubmit={messageForm.handleSubmit(async (values) => {
                const ok = await post("comments", values, "Catatan berhasil dikirim.");
                if (ok) messageForm.reset({ body: "", type: values.type });
              })}
              className="mt-5 space-y-3 border-t border-slate-100 pt-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">Template balasan cepat:</span>
                <div className="flex flex-wrap gap-1.5">
                  {CANNED_REPLIES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => messageForm.setValue("body", tpl.body, { shouldValidate: true })}
                      className="rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 hover:border-[#D9B6AE] hover:bg-[#FBF4F2] hover:text-[#6B2D26]"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
                <Field label="Komentar / Catatan" error={messageForm.formState.errors.body?.message}>
                  <textarea
                    {...messageForm.register("body")}
                    rows={3}
                    className={`${inputClass} resize-y`}
                    placeholder="Tulis langkah penanganan atau informasi untuk pelapor..."
                  />
                </Field>
                <Field label="Visibilitas">
                  <select {...messageForm.register("type")} className={inputClass}>
                    <option value="PUBLIC">Publik</option>
                    <option value="INTERNAL">Internal</option>
                  </select>
                </Field>
              </div>
              <Button type="submit" loading={busy}>
                <Send size={15} />
                Simpan Catatan
              </Button>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-900">Tindakan Penanganan</h2>
            <form
              onSubmit={priorityForm.handleSubmit(async (values) => {
                const ok = await post("update-priority", values, "Prioritas tiket diperbarui.");
                if (ok) priorityForm.reset({ value: "", reason: "" });
              })}
              className="mt-4 space-y-2.5"
            >
              <Field label="Ubah prioritas" error={priorityForm.formState.errors.value?.message ?? priorityForm.formState.errors.reason?.message}>
                <select {...priorityForm.register("value")} className={inputClass}>
                  <option value="">Pilih prioritas</option>
                  <option value="LOW">Rendah</option>
                  <option value="MEDIUM">Sedang</option>
                  <option value="HIGH">Tinggi</option>
                  <option value="CRITICAL">Kritis</option>
                </select>
                <input
                  {...priorityForm.register("reason")}
                  className={`${inputClass} mt-2`}
                  placeholder="Alasan perubahan prioritas"
                />
              </Field>
              <Button type="submit" variant="secondary" loading={busy}>
                Simpan Prioritas
              </Button>
            </form>

            <form
              onSubmit={categoryForm.handleSubmit(async (values) => {
                const ok = await post("update-category", values, "Kategori tiket diperbarui.");
                if (ok) categoryForm.reset({ value: "", reason: "" });
              })}
              className="mt-5 space-y-2.5 border-t border-slate-100 pt-5"
            >
              <Field label="Ubah kategori" error={categoryForm.formState.errors.value?.message ?? categoryForm.formState.errors.reason?.message}>
                <select {...categoryForm.register("value")} className={inputClass}>
                  <option value="">Pilih kategori</option>
                  {categories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <input
                  {...categoryForm.register("reason")}
                  className={`${inputClass} mt-2`}
                  placeholder="Alasan perubahan kategori"
                />
              </Field>
              <Button type="submit" variant="secondary" loading={busy}>
                Simpan Kategori
              </Button>
            </form>

            <form
              onSubmit={workForm.handleSubmit(async (values) => {
                const ok = await post("work-logs", values, "Waktu kerja dicatat.");
                if (ok) workForm.reset({ minutes: 0, description: "" });
              })}
              className="mt-5 space-y-3 border-t border-slate-100 pt-5"
            >
              <Field label="Waktu kerja (menit)" error={workForm.formState.errors.minutes?.message}>
                <input {...workForm.register("minutes")} type="number" min={1} className={inputClass} placeholder="30" />
              </Field>
              <Field label="Langkah penanganan" error={workForm.formState.errors.description?.message}>
                <textarea {...workForm.register("description")} rows={2} className={inputClass} placeholder="Penanganan yang dikerjakan..." />
              </Field>
              <Button type="submit" variant="secondary" loading={busy}>
                <Wrench size={15} />
                Catat Waktu Kerja
              </Button>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldAlert size={18} className="text-rose-600" />
              Eskalasi
            </h2>
            <form
              onSubmit={escalationForm.handleSubmit(async (values) => {
                const ok = await post("escalate", values, "Tiket dieskalasikan ke Head IT.");
                if (ok) escalationForm.reset({ reason: "" });
              })}
              className="mt-4 space-y-3"
            >
              <Field label="Alasan wajib" error={escalationForm.formState.errors.reason?.message}>
                <textarea
                  {...escalationForm.register("reason")}
                  rows={3}
                  className={inputClass}
                  placeholder="Jelaskan kendala yang memerlukan keputusan atau persetujuan Head IT"
                />
              </Field>
              <Button type="submit" variant="danger" loading={busy}>
                Eskalasi ke Head IT
              </Button>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-900">Penyelesaian</h2>
            <form
              onSubmit={solutionForm.handleSubmit(async (values) => {
                const ok = await post("resolve", values, "Tiket ditandai selesai.");
                if (ok) solutionForm.reset({ solution: "" });
              })}
              className="mt-4 space-y-3"
            >
              <Field label="Solusi wajib" error={solutionForm.formState.errors.solution?.message}>
                <textarea
                  {...solutionForm.register("solution")}
                  rows={4}
                  className={inputClass}
                  placeholder="Tuliskan solusi akhir yang telah diverifikasi..."
                />
              </Field>
              <Button type="submit" className="w-full" loading={busy}>
                Tandai Selesai
              </Button>
            </form>
            <Button
              variant="secondary"
              className="mt-3 w-full"
              loading={busy}
              onClick={() =>
                void post(
                  "knowledge-suggestion",
                  { title: ticket.title, content: ticket.description },
                  "Usulan artikel Knowledge Base dikirim ke Head IT.",
                )
              }
            >
              Jadikan Artikel Knowledge Base
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Paperclip size={18} />
              Lampiran ({ticket.attachments?.length ?? 0})
            </h2>
            <div className="mt-3 space-y-2.5">
              {ticket.attachments?.map((item) => {
                const isImage = item.mimeType?.startsWith("image/") && item.url;
                return (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-2.5">
                    {isImage && (
                      <a href={item.url} target="_blank" rel="noreferrer" className="mb-2 block overflow-hidden rounded border border-slate-100">
                        <img src={item.url} alt={item.fileName} className="h-28 w-full object-cover" />
                      </a>
                    )}
                    <a
                      className="flex items-center gap-2 text-xs font-semibold text-[#7A332A] hover:underline"
                      href={item.url ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <FileText size={14} className="shrink-0" />
                      <span className="truncate">{item.fileName}</span>
                    </a>
                  </div>
                );
              })}
            </div>
            <label className="mt-4 flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-3 py-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              <FileText size={15} className="mr-2" />
              {file?.name ?? "Pilih lampiran baru"}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx"
                className="hidden"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>
            {file && (
              <Button className="mt-2 w-full" loading={busy} onClick={() => void submitFile()}>
                Unggah Lampiran
              </Button>
            )}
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
