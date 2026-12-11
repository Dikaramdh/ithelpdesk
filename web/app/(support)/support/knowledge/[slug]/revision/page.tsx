"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../../../lib/api";
import type { Article } from "../../../../../../lib/types";
import { Button, Card, ErrorState, Field, inputClass, LoadingState, PageTitle } from "../../../../../../components/ui";

const schema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter"),
  content: z.string().trim().min(30, "Isi revisi minimal 30 karakter"),
  reason: z.string().trim().min(10, "Alasan perubahan minimal 10 karakter"),
});
type Values = z.infer<typeof schema>;

export default function RevisionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  useEffect(() => {
    void apiFetch<{ data: { article: Article } }>(`/api/knowledge/articles/${slug}`)
      .then((result) => {
        reset({
          title: result.data.article.title,
          content: result.data.article.content,
          reason: "",
        });
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [slug, reset]);

  async function submit(values: Values) {
    setError("");
    try {
      await apiFetch(`/api/support/knowledge/articles/${slug}/revisions`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      setDone(true);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Usulan revisi belum dapat dikirim.");
    }
  }

  if (loading) return <Card><LoadingState rows={4} /></Card>;

  return (
    <div>
      <Link
        href={`/support/knowledge/${slug}`}
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-stone-500 transition-colors hover:text-[#7A332A]"
      >
        <ArrowLeft size={16} />
        Kembali ke artikel
      </Link>
      <PageTitle
        eyebrow="Knowledge Base"
        title="Usulkan Revisi Artikel"
        description="Perbarui konten panduan agar tetap akurat; usulan akan ditinjau oleh Head IT sebelum dipublikasikan."
      />
      {error && (
        <div className="mb-4">
          <ErrorState message={error} />
        </div>
      )}
      {done ? (
        <Card className="max-w-xl p-8 text-center">
          <CheckCircle2 className="mx-auto text-emerald-600" size={34} />
          <h2 className="mt-3 text-base font-bold text-slate-900">Revisi berhasil dikirim</h2>
          <p className="mt-2 text-sm text-slate-500">
            Usulan pembaruan artikel Anda menunggu tinjauan dan persetujuan Head IT.
          </p>
          <Link href="/support/knowledge" className="mt-5 inline-block">
            <Button variant="secondary">Kembali ke Knowledge Base</Button>
          </Link>
        </Card>
      ) : (
        <Card className="max-w-3xl p-6">
          <form onSubmit={handleSubmit(submit)} className="space-y-5">
            <Field label="Judul revisi" error={errors.title?.message}>
              <input {...register("title")} className={inputClass} />
            </Field>
            <Field label="Isi artikel yang diperbarui" error={errors.content?.message}>
              <textarea {...register("content")} rows={10} className={`${inputClass} resize-y`} />
            </Field>
            <Field label="Alasan perubahan" error={errors.reason?.message}>
              <textarea
                {...register("reason")}
                rows={3}
                className={`${inputClass} resize-y`}
                placeholder="Jelaskan bagian yang perlu diperbarui atau ditambahkan..."
              />
            </Field>
            <div className="flex justify-end gap-3">
              <Link href={`/support/knowledge/${slug}`}>
                <Button type="button" variant="secondary">Batal</Button>
              </Link>
              <Button type="submit" loading={isSubmitting}>
                Kirim Revisi
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
