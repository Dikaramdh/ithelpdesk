"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Escalation } from "../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle, StatusBadge } from "../../../../components/ui";

const respondSchema = z.object({
  instruction: z.string().trim().min(5, "Arahan minimal 5 karakter"),
  status: z.enum(["ACKNOWLEDGED", "RESOLVED"]),
});
type RespondValues = z.infer<typeof respondSchema>;

export default function HeadEscalationsPage() {
  const [items, setItems] = useState<Escalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ data: { escalations: Escalation[] } }>("/api/head/escalations");
      setItems(result.data.escalations);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Daftar eskalasi belum dapat dimuat.");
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
        eyebrow="Koordinasi & Keputusan"
        title="Daftar Eskalasi"
        description="Tinjau tiket yang dieskalasikan oleh teknisi IT Support dan berikan arahan penyelesaian."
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
          <LoadingState rows={4} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada eskalasi"
            description="Tiket yang dieskalasikan oleh IT Support akan muncul di sini."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <EscalationCard
              key={item.id}
              item={item}
              onSuccess={(ticketNumber) => {
                setNotice(`Arahan untuk eskalasi ${ticketNumber} berhasil dikirim.`);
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

function EscalationCard({
  item,
  onSuccess,
  onError,
}: {
  item: Escalation;
  onSuccess: (ticketNumber: string) => void;
  onError: (message: string) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RespondValues>({
    resolver: zodResolver(respondSchema),
    defaultValues: {
      instruction: item.instruction ?? "",
      status: item.status === "RESOLVED" ? "RESOLVED" : "ACKNOWLEDGED",
    },
  });

  async function submit(values: RespondValues) {
    try {
      await apiFetch(`/api/head/escalations/${item.id}/respond`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      onSuccess(item.ticket.ticketNumber);
    } catch (reason) {
      onError(reason instanceof ApiError ? reason.message : "Gagal menyimpan respons eskalasi.");
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/head/tickets/${item.ticket.id}`}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#7A332A] hover:underline"
            >
              {item.ticket.ticketNumber}
              <ArrowRight size={13} />
            </Link>
            <StatusBadge value={item.ticket.priority} />
          </div>
          <h2 className="mt-1.5 text-base font-bold text-slate-900">{item.ticket.title}</h2>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Dieskalasikan oleh {item.fromUser?.name ?? "IT Support"} ·{" "}
            {new Date(item.createdAt).toLocaleString("id-ID")}
          </p>
        </div>
        <StatusBadge value={item.status} />
      </div>

      <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50/60 p-3.5 text-sm text-rose-900">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-rose-700">
          <ShieldAlert size={14} />
          Alasan Eskalasi
        </p>
        <p className="mt-1 leading-6">{item.reason}</p>
      </div>

      <form onSubmit={handleSubmit(submit)} className="mt-5 grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-[1fr_200px_auto] lg:items-end">
        <Field label="Arahan Head IT" error={errors.instruction?.message}>
          <input
            {...register("instruction")}
            className={inputClass}
            placeholder="Berikan instruksi teknis, otorisasi pengadaan, atau langkah tindak lanjut..."
          />
        </Field>
        <Field label="Status Eskalasi">
          <select {...register("status")} className={inputClass}>
            <option value="ACKNOWLEDGED">Ditinjau (Dalam Arahan)</option>
            <option value="RESOLVED">Selesai</option>
          </select>
        </Field>
        <Button type="submit" loading={isSubmitting}>
          <CheckCircle2 size={15} />
          Simpan Arahan
        </Button>
      </form>
    </Card>
  );
}
