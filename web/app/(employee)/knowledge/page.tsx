"use client";

import Link from "next/link";
import { BookOpen, Search, SlidersHorizontal, ThumbsUp } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../lib/api";
import type { Article, Category } from "../../../lib/types";
import { Card, EmptyState, ErrorState, LoadingState, PageTitle, inputClass } from "../../../components/ui";

export default function KnowledgePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(q = query, cat = category) {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ data: { articles: Article[] } }>(
        `/api/knowledge/articles?search=${encodeURIComponent(q)}&categoryId=${encodeURIComponent(cat)}`,
      );
      setArticles(result.data.articles);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Knowledge Base belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initialQ = new URLSearchParams(window.location.search).get("q") ?? "";
    setQuery(initialQ);
    void apiFetch<{ data: { categories: Category[] } }>("/api/knowledge/categories")
      .then((result) => setCategories(result.data.categories))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(query, category), 250);
    return () => window.clearTimeout(timer);
  }, [query, category]);

  return (
    <div>
      <PageTitle
        eyebrow="Pusat Bantuan Mandiri"
        title="Knowledge Base"
        description="Temukan panduan praktis dan langkah pemecahan masalah IT yang sudah terverifikasi."
      />

      <Card className="mb-6 p-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void load();
          }}
          className="flex flex-col gap-3 md:flex-row"
        >
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} pl-10`}
              placeholder="Cari artikel panduan (contoh: VPN, printer, email)..."
            />
          </div>
          <div className="relative md:w-64">
            <SlidersHorizontal size={16} className="absolute left-3.5 top-3 text-slate-400" />
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={`${inputClass} pl-10`}
            >
              <option value="">Semua kategori</option>
              {categories.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </form>
      </Card>

      {error ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : loading ? (
        <Card>
          <LoadingState rows={4} />
        </Card>
      ) : articles.length === 0 ? (
        <Card>
          <EmptyState
            title="Artikel belum ditemukan"
            description="Coba kata kunci lain atau buat tiket baru untuk bantuan langsung dari tim IT."
          />
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {articles.map((article) => (
            <Link href={`/knowledge/${article.slug}`} key={article.id}>
              <Card className="flex h-full flex-col justify-between p-5 transition-colors hover:border-[#D9B6AE] hover:bg-[#FBF4F2]/40">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#7A332A]">
                      <BookOpen size={15} />
                      {article.category.name}
                    </span>
                    {typeof article.helpfulYes === "number" && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400 tabular-nums">
                        <ThumbsUp size={12} />
                        {article.helpfulYes}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-3 text-base font-bold text-slate-900">{article.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">
                    {article.summary ?? article.content}
                  </p>
                </div>
                <p className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-400 tabular-nums">
                  Diperbarui {new Date(article.updatedAt).toLocaleDateString("id-ID")}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
