"use client";

import Link from "next/link";
import { ArrowLeft, FilePlus2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../../lib/api";
import { Button, Card, ErrorState, Field, inputClass, PageTitle } from "../../../../../components/ui";

const schema = z.object({ title: z.string().min(5), categoryId: z.string().uuid(), content: z.string().min(30) }); type FormValues = z.infer<typeof schema>;
export default function SuggestArticle() { const [error, setError] = useState(""); const [done, setDone] = useState(false); const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema) }); async function submit(values: FormValues) { try { await apiFetch("/api/baru/support/knowledge/suggestions", { method: "POST", body: JSON.stringify(values) }); setDone(true); } catch (reason) { setError(reason instanceof ApiError ? reason.message : "Usulan belum dapat dikirim."); } } return <div><Link href="/support/knowledge" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500"><ArrowLeft size={16} />Kembali</Link><PageTitle eyebrow="Knowledge Base" title="Usulkan Artikel Baru" description="Usulan akan ditinjau oleh Head IT sebelum dipublikasikan." />{error && <ErrorState message={error} />}{done ? <Card className="p-8 text-center"><FilePlus2 className="mx-auto text-emerald-600" size={32} /><h2 className="mt-3 font-bold">Usulan berhasil dikirim</h2><p className="mt-2 text-sm text-slate-500">Pantau status persetujuannya pada daftar Knowledge Base.</p></Card> : <Card className="max-w-3xl p-6"><form onSubmit={handleSubmit(submit)} className="space-y-5"><Field label="Judul" error={errors.title?.message}><input {...register("title")} className={inputClass} /></Field><Field label="ID Kategori" error={errors.categoryId?.message}><input {...register("categoryId")} className={inputClass} placeholder="UUID kategori" /></Field><Field label="Isi artikel" error={errors.content?.message}><textarea {...register("content")} rows={12} className={`${inputClass} resize-y`} /></Field><Button type="submit" loading={isSubmitting}>Kirim Usulan</Button></form></Card>}</div>; }
