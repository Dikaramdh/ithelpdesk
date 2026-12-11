"use client";

import Link from "next/link";
import { BookOpen, FilePlus2, Search, ThumbsUp } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Article, Category } from "../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageTitle, inputClass } from "../../../../components/ui";

export default function SupportKnowledge() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [a, c] = await Promise.all([
        apiFetch<{ data: { articles: Article[] } }>(
          `/api/support/knowledge/articles?search=${encodeURIComponent(query)}&categoryId=${encodeURIComponent(category)}`,
        ),
        apiFetch<{ data: { categories: Category[] } }>("/api/knowledge/categories"),
      ]);
      setArticles(a.data.articles);
      setCategories(c.data.categories);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Knowledge Base belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [query, category]);

  return (
    <div>
      <PageTitle
        eyebrow="Dokumentasi Solusi"
        title="Knowledge Base"
        description="Gunakan artikel panduan yang tersedia atau ajukan artikel baru untuk persetujuan Head IT."
        action={
          <Link href="/support/knowledge/suggest">
            <Button>
              <FilePlus2 size={16} />
              Usulkan Artikel
            </Button>
          </Link>
        }
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} pl-10`}
              placeholder="Cari artikel panduan..."
            />
          </div>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={`${inputClass} md:w-64`}
          >
            <option value="">Semua kategori</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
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
            title="Artikel belum tersedia"
            description="Ubah filter pencarian atau usulkan artikel panduan baru."
          />
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {articles.map((article) => (
            <Link key={article.id} href={`/support/knowledge/${article.slug}`}>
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
