"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../../../lib/api";
import { Button, Card, ErrorState, Field, inputClass, PageTitle } from "../../../../../../components/ui";

const schema = z.object({ title: z.string().min(5), content: z.string().min(30), reason: z.string().min(10) }); type Values = z.infer<typeof schema>;
export default function RevisionPage() { const { slug } = useParams<{ slug: string }>(); const [error, setError] = useState(""); const [done, setDone] = useState(false); const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) }); async function submit(values: Values) { try { await apiFetch(`/api/baru/support/knowledge/articles/${slug}/revisions`, { method: "POST", body: JSON.stringify(values) }); setDone(true); } catch (reason) { setError(reason instanceof ApiError ? reason.message : "Usulan revisi belum dapat dikirim."); } } return <div><Link href={`/support/knowledge/${slug}`} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500"><ArrowLeft size={16} />Kembali ke artikel</Link><PageTitle eyebrow="Knowledge Base" title="Usulkan Revisi" description="Sampaikan perubahan yang diperlukan agar artikel tetap akurat." />{error && <ErrorState message={error} />}{done ? <Card className="p-8 text-center"><h2 className="font-bold">Revisi berhasil dikirim</h2><p className="mt-2 text-sm text-slate-500">Usulan akan ditinjau oleh Head IT.</p></Card> : <Card className="max-w-3xl p-6"><form onSubmit={handleSubmit(submit)} className="space-y-5"><Field label="Judul revisi" error={errors.title?.message}><input {...register("title")} className={inputClass} /></Field><Field label="Isi revisi" error={errors.content?.message}><textarea {...register("content")} rows={10} className={`${inputClass} resize-y`} /></Field><Field label="Alasan perubahan" error={errors.reason?.message}><textarea {...register("reason")} rows={4} className={`${inputClass} resize-y`} /></Field><Button type="submit" loading={isSubmitting}>Kirim Revisi</Button></form></Card>}</div>; }
