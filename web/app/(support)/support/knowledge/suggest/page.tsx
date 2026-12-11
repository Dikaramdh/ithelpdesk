"use client";

import Link from "next/link";
import { ArrowLeft, FilePlus2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../../lib/api";
import type { Category } from "../../../../../lib/types";
import { Button, Card, ErrorState, Field, inputClass, PageTitle } from "../../../../../components/ui";

const schema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter"),
  categoryId: z.string().uuid("Pilih kategori artikel"),
  content: z.string().trim().min(30, "Isi artikel minimal 30 karakter"),
});
type FormValues = z.infer<typeof schema>;

export default function SuggestArticle() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    void apiFetch<{ data: { categories: Category[] } }>("/api/knowledge/categories")
      .then((result) => setCategories(result.data.categories))
      .catch(() => setError("Kategori Knowledge Base belum dapat dimuat."));
  }, []);

  async function submit(values: FormValues) {
    setError("");
    try {
      await apiFetch("/api/support/knowledge/suggestions", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setDone(true);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Usulan belum dapat dikirim.");
    }
  }

  return (
    <div>
      <Link
        href="/support/knowledge"
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-stone-500 transition-colors hover:text-[#7A332A]"
      >
        <ArrowLeft size={16} />
        Kembali ke Knowledge Base
      </Link>
      <PageTitle
        eyebrow="Knowledge Base"
        title="Usulkan Artikel Baru"
        description="Bagikan solusi teknis yang sering ditemui; usulan akan ditinjau Head IT sebelum dipublikasikan."
      />
      {error && (
        <div className="mb-4">
          <ErrorState message={error} />
        </div>
      )}
      {done ? (
        <Card className="max-w-xl p-8 text-center">
          <FilePlus2 className="mx-auto text-emerald-600" size={34} />
          <h2 className="mt-3 text-base font-bold text-slate-900">Usulan berhasil dikirim</h2>
          <p className="mt-2 text-sm text-slate-500">
            Artikel akan tampil di Knowledge Base setelah disetujui oleh Head IT.
          </p>
          <Link href="/support/knowledge" className="mt-5 inline-block">
            <Button variant="secondary">Kembali ke Daftar Artikel</Button>
          </Link>
        </Card>
      ) : (
        <Card className="max-w-3xl p-6">
          <form onSubmit={handleSubmit(submit)} className="space-y-5">
            <Field label="Judul Artikel" error={errors.title?.message}>
              <input
                {...register("title")}
                className={inputClass}
                placeholder="Contoh: Panduan Reset Koneksi Printer Thermal Kasir"
              />
            </Field>
            <Field label="Kategori" error={errors.categoryId?.message}>
              <select {...register("categoryId")} className={inputClass}>
                <option value="">Pilih kategori artikel</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Isi Panduan Lengkap" error={errors.content?.message}>
              <textarea
                {...register("content")}
                rows={12}
                className={`${inputClass} resize-y`}
                placeholder="Tuliskan gejala kendala, langkah pengecekan, dan solusi terverifikasi..."
              />
            </Field>
            <div className="flex justify-end gap-3">
              <Link href="/support/knowledge">
                <Button type="button" variant="secondary">Batal</Button>
              </Link>
              <Button type="submit" loading={isSubmitting}>
                Kirim Usulan
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
