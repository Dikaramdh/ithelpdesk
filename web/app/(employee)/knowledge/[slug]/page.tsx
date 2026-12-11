"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, ThumbsDown, ThumbsUp } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Article } from "../../../../lib/types";
import { Button, Card, ErrorState, LoadingState, NoticeBanner, PageTitle } from "../../../../components/ui";

export default function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<"yes" | "no" | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    void apiFetch<{ data: { article: Article } }>(`/api/knowledge/articles/${slug}`)
      .then((result) => setArticle(result.data.article))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Artikel belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, [slug]);

  async function sendFeedback(value: "yes" | "no") {
    if (!article) return;
    setFeedback(value);
    try {
      await apiFetch(`/api/knowledge/articles/${article.id}/feedback`, {
        method: "POST",
        body: JSON.stringify({ helpful: value === "yes" }),
      });
      setSent(true);
    } catch {
      setError("Masukan belum dapat dikirim. Coba beberapa saat lagi.");
    }
  }

  if (loading) return <Card><LoadingState rows={5} /></Card>;
  if (error && !article) return <ErrorState message={error} />;
  if (!article) return <ErrorState message="Artikel tidak ditemukan." />;

  return (
    <div>
      <Link
        href="/knowledge"
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-stone-500 transition-colors hover:text-[#6B2D26]"
      >
        <ArrowLeft size={16} />
        Kembali ke Knowledge Base
      </Link>
      <PageTitle
        eyebrow={article.category.name}
        title={article.title}
        description={`Diperbarui ${new Date(article.updatedAt).toLocaleDateString("id-ID")}`}
      />
      {error && (
        <div className="mb-4">
          <ErrorState message={error} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_330px]">
        <Card className="p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3 rounded-lg border border-[#E8CFC9] bg-[#FBF4F2] p-4 text-sm text-[#54211B]">
            <BookOpen size={18} className="shrink-0 text-[#7A332A]" />
            <span>Ikuti langkah-langkah berikut secara berurutan untuk menyelesaikan kendala Anda.</span>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{article.content}</div>
        </Card>

        <Card className="h-fit p-5">
          <h2 className="text-base font-bold text-slate-900">Apakah artikel ini membantu?</h2>
          {sent ? (
            <div className="mt-4">
              <NoticeBanner message="Terima kasih atas masukan Anda." />
            </div>
          ) : (
            <div className="mt-4 flex gap-2">
              <Button
                variant={feedback === "yes" ? "primary" : "secondary"}
                onClick={() => void sendFeedback("yes")}
              >
                <ThumbsUp size={15} />
                Ya, membantu
              </Button>
              <Button
                variant={feedback === "no" ? "danger" : "secondary"}
                onClick={() => void sendFeedback("no")}
              >
                <ThumbsDown size={15} />
                Belum
              </Button>
            </div>
          )}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-sm font-semibold text-slate-800">Masih membutuhkan bantuan?</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Buat tiket agar teknisi IT Support dapat menindaklanjuti kendala Anda secara langsung.
            </p>
            <Link
              href="/tickets/new"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7A332A] hover:underline"
            >
              Buat tiket baru
              <ArrowRight size={15} />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
