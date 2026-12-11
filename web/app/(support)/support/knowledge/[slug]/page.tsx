"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, Edit3, ThumbsDown, ThumbsUp } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../../lib/api";
import type { Article } from "../../../../../lib/types";
import { Button, Card, ErrorState, LoadingState, NoticeBanner, PageTitle } from "../../../../../components/ui";

export default function SupportArticle() {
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
      setError("Masukan belum dapat dikirim.");
    }
  }

  if (loading) return <Card><LoadingState rows={5} /></Card>;
  if (error && !article) return <ErrorState message={error} />;
  if (!article) return <ErrorState message="Artikel tidak ditemukan." />;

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
        eyebrow={article.category.name}
        title={article.title}
        description={`Artikel panduan penanganan IT · Diperbarui ${new Date(article.updatedAt).toLocaleDateString("id-ID")}`}
      />
      {error && (
        <div className="mb-4">
          <ErrorState message={error} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_330px]">
        <Card className="p-7">
          <div className="mb-6 flex items-center gap-3 rounded-lg border border-[#E8CFC9] bg-[#FBF4F2]/70 p-4 text-sm font-medium text-[#54211B]">
            <BookOpen size={18} className="shrink-0 text-[#7A332A]" />
            Referensi solusi resmi tim IT Jagat Satwa Nusantara
          </div>
          <div className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{article.content}</div>
        </Card>

        <Card className="h-fit p-5">
          <h2 className="text-base font-bold text-slate-900">Usulkan Revisi</h2>
          <p className="mt-1.5 text-sm leading-6 text-slate-500">
            Temukan informasi atau langkah yang perlu diperbarui? Kirim usulan revisi untuk ditinjau Head IT.
          </p>
          <Link href={`/support/knowledge/${article.slug}/revision`} className="mt-4 inline-block">
            <Button variant="secondary">
              <Edit3 size={15} />
              Ajukan Revisi
            </Button>
          </Link>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-sm font-semibold text-slate-800">Apakah artikel ini membantu?</p>
            {sent ? (
              <div className="mt-3">
                <NoticeBanner message="Terima kasih atas masukan Anda." />
              </div>
            ) : (
              <div className="mt-3 flex gap-2">
                <Button
                  variant={feedback === "yes" ? "primary" : "secondary"}
                  onClick={() => void sendFeedback("yes")}
                >
                  <ThumbsUp size={15} />
                  Ya
                </Button>
                <Button
                  variant={feedback === "no" ? "danger" : "secondary"}
                  onClick={() => void sendFeedback("no")}
                >
                  <ThumbsDown size={15} />
                  Tidak
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
