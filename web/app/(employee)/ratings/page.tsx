"use client";

import { Check, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../lib/api";
import type { Ticket } from "../../../lib/types";
import { Button, Card, EmptyState, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle } from "../../../components/ui";

const ratingSchema = z.object({
  score: z.coerce.number().int().min(1, "Pilih 1 sampai 5 bintang").max(5),
  comment: z.string().max(500).optional(),
});
type RatingForm = z.infer<typeof ratingSchema>;

export default function RatingsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void apiFetch<{ data: { tickets: Ticket[] } }>("/api/tickets?mine=true&unrated=true")
      .then((result) =>
        setTickets(result.data.tickets.filter((ticket) => ["RESOLVED", "CLOSED"].includes(ticket.status))),
      )
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Daftar penilaian belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  const remaining = tickets.filter((ticket) => !submitted.includes(ticket.id));

  return (
    <div>
      <PageTitle
        eyebrow="Umpan Balik Layanan"
        title="Penilaian Layanan"
        description="Bantu kami meningkatkan kualitas dukungan IT dengan memberikan penilaian untuk tiket yang telah selesai."
      />

      {notice && (
        <div className="mb-5">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}

      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <Card>
          <LoadingState rows={3} />
        </Card>
      ) : remaining.length === 0 ? (
        <Card>
          <EmptyState
            title={submitted.length > 0 ? "Semua tiket sudah dinilai" : "Tidak ada tiket untuk dinilai"}
            description={
              submitted.length > 0
                ? "Terima kasih atas masukan dan penilaian Anda."
                : "Tiket yang sudah selesai dan belum diberi penilaian akan muncul di sini."
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {remaining.map((ticket) => (
            <RatingCard
              key={ticket.id}
              ticket={ticket}
              onSuccess={(ticketNumber) => {
                setSubmitted((current) => [...current, ticket.id]);
                setNotice(`Penilaian untuk tiket ${ticketNumber} berhasil disimpan.`);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function RatingCard({
  ticket,
  onSuccess,
}: {
  ticket: Ticket;
  onSuccess: (ticketNumber: string) => void;
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RatingForm>({
    resolver: zodResolver(ratingSchema) as never,
    defaultValues: { score: 0 },
  });
  const score = watch("score");

  async function submit(values: RatingForm) {
    setSending(true);
    setError("");
    try {
      await apiFetch(`/api/tickets/${ticket.id}/rating`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      onSuccess(ticket.ticketNumber);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Penilaian belum dapat dikirim.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-xs font-semibold text-[#7A332A]">{ticket.ticketNumber}</p>
          <h2 className="mt-1 text-base font-bold text-slate-900">{ticket.title}</h2>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Diselesaikan {new Date(ticket.updatedAt).toLocaleDateString("id-ID")}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              type="button"
              key={value}
              onClick={() => setValue("score", value, { shouldValidate: true })}
              className={`rounded-md p-1.5 transition ${
                value <= score ? "text-amber-400" : "text-slate-300 hover:text-amber-300"
              }`}
              aria-label={`${value} bintang`}
            >
              <Star size={24} fill="currentColor" />
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit(submit)}
        className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end"
      >
        <input type="hidden" {...register("score")} />
        <div className="flex-1">
          <Field label="Komentar (opsional)" error={errors.score?.message ?? error}>
            <input
              {...register("comment")}
              className={inputClass}
              placeholder="Bagikan pengalaman penanganan oleh tim IT..."
            />
          </Field>
        </div>
        <Button type="submit" loading={sending}>
          <Check size={16} />
          Kirim Penilaian
        </Button>
      </form>
    </Card>
  );
}
