"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Article } from "../../../../lib/types";
import { Button, Card, ErrorState, LoadingState, PageTitle } from "../../../../components/ui";

export default function ArticlePage() { const { slug } = useParams<{ slug: string }>(); const [article, setArticle] = useState<Article | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [feedback, setFeedback] = useState<"yes" | "no" | null>(null); const [sent, setSent] = useState(false);
  useEffect(() => { void apiFetch<{ data: { article: Article } }>(`/api/baru/knowledge/articles/${slug}`).then((result) => setArticle(result.data.article)).catch((reason) => setError(reason instanceof ApiError ? reason.message : "Artikel belum dapat dimuat.")).finally(() => setLoading(false)); }, [slug]);
  async function sendFeedback(value: "yes" | "no") { setFeedback(value); try { await apiFetch(`/api/baru/knowledge/articles/${article?.id}/feedback`, { method: "POST", body: JSON.stringify({ helpful: value === "yes" }) }); setSent(true); } catch { setSent(false); } }
  if (loading) return <LoadingState />; if (error || !article) return <ErrorState message={error || "Artikel tidak ditemukan."} />;
  return <div><Link href="/knowledge" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft size={16} />Kembali ke Knowledge Base</Link><PageTitle eyebrow={article.category.name} title={article.title} description={`Diperbarui ${new Date(article.updatedAt).toLocaleDateString("id-ID")}`} /><div className="grid gap-6 xl:grid-cols-[1fr_330px]"><Card className="p-6 sm:p-8"><div className="prose prose-slate max-w-none whitespace-pre-wrap text-sm leading-7 text-slate-600"><div className="mb-6 flex items-center gap-3 rounded-xl bg-blue-50 p-4 text-blue-800"><BookOpen size={20} /><span>Ikuti langkah-langkah berikut untuk mencoba menyelesaikan kendala Anda.</span></div>{article.content}</div></Card><Card className="h-fit p-5"><h2 className="font-bold">Apakah artikel ini membantu?</h2>{sent ? <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">Terima kasih atas masukan Anda.</div> : <div className="mt-4 flex gap-2"><Button variant={feedback === "yes" ? "primary" : "secondary"} onClick={() => sendFeedback("yes")}><ThumbsUp size={16} />Ya</Button><Button variant={feedback === "no" ? "danger" : "secondary"} onClick={() => sendFeedback("no")}><ThumbsDown size={16} />Tidak</Button></div>}<div className="mt-6 border-t border-slate-100 pt-5"><p className="text-sm font-semibold">Belum menemukan jawaban?</p><Link href="/tickets/new" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-blue-700">Buat tiket baru <Check size={15} /></Link></div></Card></div></div>;
}
