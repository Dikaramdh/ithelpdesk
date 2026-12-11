"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileText, Lightbulb, Upload, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError, uploadTicketAttachment } from "../../../../lib/api";
import type { Article, Category } from "../../../../lib/types";
import { Button, Card, ErrorState, Field, inputClass, NoticeBanner, PageTitle } from "../../../../components/ui";

const ticketSchema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter").max(200),
  categoryId: z.string().uuid("Pilih kategori kendala"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"], {
    message: "Pilih tingkat prioritas",
  }),
  description: z.string().trim().min(20, "Deskripsi minimal 20 karakter"),
});

type TicketForm = z.infer<typeof ticketSchema>;

export default function NewTicketPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [createdTicket, setCreatedTicket] = useState<{ id: string; ticketNumber: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<TicketForm>({
    resolver: zodResolver(ticketSchema),
    defaultValues: { priority: "MEDIUM" },
  });

  const title = watch("title", "");

  useEffect(() => {
    void apiFetch<{ data: { categories: Category[] } }>("/api/ticket-categories")
      .then((result) => setCategories(result.data.categories))
      .catch(() => setError("Kategori tiket belum dapat dimuat."));
  }, []);

  useEffect(() => {
    if (title.trim().length < 3) {
      setArticles([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void apiFetch<{ data: { articles: Article[] } }>(
        `/api/knowledge/articles?search=${encodeURIComponent(title)}`,
      )
        .then((result) => setArticles(result.data.articles.slice(0, 4)))
        .catch(() => setArticles([]));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [title]);

  const onSubmit = async (values: TicketForm) => {
    setError("");
    setCreatedTicket(null);
    setSubmitting(true);
    try {
      const result = await apiFetch<{ data: { ticket: { id: string; ticketNumber: string } } }>(
        "/api/tickets",
        {
          method: "POST",
          body: JSON.stringify(values),
        },
      );
      const ticket = result.data.ticket;
      for (const file of files) {
        await uploadTicketAttachment(`/api/tickets/${ticket.id}/attachments`, file);
      }
      setCreatedTicket(ticket);
      setFiles([]);
      reset({ title: "", categoryId: "", priority: "MEDIUM", description: "" });
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Tiket belum dapat dikirim.");
    } finally {
      setSubmitting(false);
    }
  };

  function selectFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files ?? []);
    const oversized = incoming.find((file) => file.size > 10 * 1024 * 1024);
    if (oversized) {
      setError(`${oversized.name}: ukuran file maksimal 10 MB.`);
      event.target.value = "";
      return;
    }
    setError("");
    setFiles((current) => [...current, ...incoming].slice(0, 3));
    event.target.value = "";
  }

  return (
    <div>
      <Link
        href="/dashboard"
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-stone-500 transition-colors hover:text-[#6B2D26]"
      >
        <ArrowLeft size={16} />
        Kembali ke Dashboard
      </Link>
      <PageTitle
        eyebrow="Permintaan Bantuan"
        title="Buat Tiket Baru"
        description="Ceritakan kendala Anda secara detail agar tim IT Support dapat menanganinya lebih cepat dan tepat."
      />

      {error && (
        <div className="mb-5">
          <ErrorState message={error} />
        </div>
      )}

      {createdTicket && (
        <div className="mb-5">
          <NoticeBanner
            message={`Tiket ${createdTicket.ticketNumber} berhasil dibuat dan diteruskan ke antrean IT Support.`}
            onClose={() => setCreatedTicket(null)}
          />
          <div className="mt-2 flex gap-3 pl-1 text-sm font-semibold text-[#7A332A]">
            <Link href={`/tickets/${createdTicket.id}`} className="inline-flex items-center gap-1.5 underline">
              <CheckCircle2 size={15} />
              Lihat Detail Tiket
            </Link>
            <Link href="/tickets" className="text-slate-600 hover:underline">
              Daftar Tiket Saya
            </Link>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Field label="Judul Kendala" error={errors.title?.message}>
              <input
                {...register("title")}
                className={inputClass}
                placeholder="Contoh: Printer kasir tidak mencetak atau WiFi tidak terhubung"
              />
            </Field>

            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Kategori" error={errors.categoryId?.message}>
                <select {...register("categoryId")} className={inputClass}>
                  <option value="">Pilih kategori</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tingkat Prioritas" error={errors.priority?.message}>
                <select {...register("priority")} className={inputClass}>
                  <option value="LOW">Rendah (Tidak menghambat kerja)</option>
                  <option value="MEDIUM">Sedang (Bisa kerja sementara)</option>
                  <option value="HIGH">Tinggi (Menghambat operasional)</option>
                  <option value="CRITICAL">Kritis (Sistem/layanan lumpuh)</option>
                </select>
              </Field>
            </div>

            <Field
              label="Deskripsi Lengkap"
              hint="Sertakan lokasi unit, kode aset bila ada, pesan error, dan waktu kejadian."
              error={errors.description?.message}
            >
              <textarea
                {...register("description")}
                rows={7}
                className={`${inputClass} resize-y`}
                placeholder="Jelaskan kendala, langkah yang sudah dicoba, dan dampaknya terhadap operasional..."
              />
            </Field>

            <Field label="Lampiran (maksimal 3 file, maks 10 MB/file)">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-5 text-center">
                <input
                  id="attachments"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx"
                  multiple
                  onChange={selectFiles}
                  className="hidden"
                />
                <label
                  htmlFor="attachments"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E8CFC9] bg-white px-4 py-2 text-sm font-semibold text-[#6B2D26] transition hover:bg-[#FBF4F2]"
                >
                  <Upload size={16} />
                  Pilih File Lampiran
                </label>
                <p className="mt-2 text-xs text-slate-400">
                  Format didukung: JPG, PNG, WebP, PDF, TXT, CSV, Word, Excel
                </p>
              </div>
              {files.length > 0 && (
                <div className="mt-3 space-y-2">
                  {files.map((file, index) => (
                    <div
                      key={`${file.name}-${index}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <span className="flex min-w-0 items-center gap-2 truncate font-medium text-slate-700">
                        <FileText size={16} className="shrink-0 text-[#7A332A]" />
                        <span className="truncate">{file.name}</span>
                        <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                          ({Math.max(1, Math.round(file.size / 1024))} KB)
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))
                        }
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Hapus lampiran"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Field>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Link href="/dashboard">
                <Button type="button" variant="secondary">
                  Batal
                </Button>
              </Link>
              <Button type="submit" loading={submitting}>
                Kirim Tiket
              </Button>
            </div>
          </form>
        </Card>

        <Card className="h-fit p-5">
          <div className="flex items-center gap-2 text-[#6B2D26]">
            <Lightbulb size={18} />
            <h2 className="text-base font-bold">Saran Knowledge Base</h2>
          </div>
          <p className="mt-1.5 text-xs leading-5 text-slate-500">
            Artikel panduan yang relevan akan muncul otomatis saat Anda mengetikkan judul kendala.
          </p>
          {articles.length === 0 ? (
            <div className="mt-5 rounded-lg border border-slate-100 bg-slate-50 p-4 text-xs text-slate-500">
              Ketik minimal 3 huruf pada kolom judul untuk melihat solusi mandiri sebelum membuat tiket.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {articles.map((article) => (
                <Link
                  key={article.id}
                  href={`/knowledge/${article.slug}`}
                  className="block rounded-lg border border-stone-200 p-3 transition hover:border-[#E8CFC9] hover:bg-[#FBF4F2]/60"
                >
                  <p className="text-xs font-semibold text-[#7A332A]">{article.category.name}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{article.title}</p>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
