"use client";

import { Check, RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../lib/api";
import { Button, Card, EmptyState, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle, StatusBadge } from "../../../../components/ui";

type Proposal = {
  id: string;
  title: string;
  content: string;
  author: { name: string };
  status: string;
  createdAt: string;
};

const schema = z.object({ note: z.string().trim().min(5, "Catatan keputusan minimal 5 karakter") });
type Values = z.infer<typeof schema>;

export default function KnowledgeApproval() {
  const [items, setItems] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setError("");
    try {
      const result = await apiFetch<{ data: { proposals: Proposal[] } }>("/api/head/knowledge/proposals");
      setItems(result.data.proposals);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Usulan Knowledge Base belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div>
      <PageTitle
        eyebrow="Tata Kelola Pengetahuan"
        title="Persetujuan Knowledge Base"
        description="Tinjau usulan artikel baru atau revisi dari teknisi IT Support sebelum dipublikasikan."
      />

      {error && (
        <div className="mb-5">
          <ErrorState message={error} retry={() => void load()} />
        </div>
      )}
      {notice && (
        <div className="mb-5">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}

      {loading ? (
        <Card>
          <LoadingState rows={3} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Tidak ada usulan tertunda"
            description="Usulan artikel dan revisi dari IT Support akan muncul di sini."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <KnowledgeCard
              key={item.id}
              item={item}
              onDone={(status) => {
                setNotice(`Usulan "${item.title}" telah ditandai ${status === "APPROVED" ? "disetujui & dipublikasikan" : status === "REVISION_REQUIRED" ? "perlu revisi" : "ditolak"}.`);
                void load();
              }}
              onError={(msg) => setError(msg)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function KnowledgeCard({
  item,
  onDone,
  onError,
}: {
  item: Proposal;
  onDone: (status: string) => void;
  onError: (msg: string) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  async function decide(status: string, value: Values) {
    try {
      await apiFetch(`/api/head/knowledge/proposals/${item.id}/decide`, {
        method: "POST",
        body: JSON.stringify({ status, ...value }),
      });
      onDone(status);
    } catch (reason) {
      onError(reason instanceof ApiError ? reason.message : "Keputusan belum dapat disimpan.");
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Diusulkan oleh {item.author.name} · {new Date(item.createdAt).toLocaleDateString("id-ID")}
          </p>
        </div>
        <StatusBadge value={item.status} />
      </div>
      <p className="mt-4 whitespace-pre-wrap rounded-lg border border-slate-100 bg-slate-50/70 p-4 text-sm leading-6 text-slate-700">
        {item.content}
      </p>
      <form
        onSubmit={handleSubmit((value) => decide("APPROVED", value))}
        className="mt-5 border-t border-slate-100 pt-4"
      >
        <Field label="Catatan keputusan" error={errors.note?.message}>
          <input {...register("note")} className={inputClass} placeholder="Tuliskan catatan tinjauan untuk penulis..." />
        </Field>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="submit" loading={isSubmitting}>
            <Check size={15} />
            Setujui & Publikasikan
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={isSubmitting}
            onClick={handleSubmit((value) => decide("REVISION_REQUIRED", value))}
          >
            <RotateCcw size={15} />
            Minta Revisi
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={isSubmitting}
            onClick={handleSubmit((value) => decide("REJECTED", value))}
          >
            <X size={15} />
            Tolak
          </Button>
        </div>
      </form>
    </Card>
  );
}
