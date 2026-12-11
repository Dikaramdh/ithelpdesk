"use client";

import { Check, History, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../lib/api";
import { Button, Card, EmptyState, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle, StatusBadge } from "../../../../components/ui";

type Approval = {
  id: string;
  ticketId: string;
  ticketNumber: string;
  title: string;
  requester: string;
  status: string;
  note?: string | null;
  createdAt: string;
};

const schema = z.object({ note: z.string().trim().min(5, "Catatan wajib diisi minimal 5 karakter") });
type Values = z.infer<typeof schema>;

export default function ApprovalsPage() {
  const [items, setItems] = useState<Approval[]>([]);
  const [history, setHistory] = useState<Approval[]>([]);
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setError("");
    try {
      const result = await apiFetch<{ data: { pending: Approval[]; history: Approval[] } }>(
        "/api/head/approvals",
      );
      setItems(result.data.pending);
      setHistory(result.data.history);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Persetujuan belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const currentList = tab === "pending" ? items : history;

  return (
    <div>
      <PageTitle
        eyebrow="Kontrol Keputusan"
        title="Persetujuan"
        description="Tinjau permintaan pengadaan atau akses khusus dan catat keputusan pada timeline tiket."
      />

      {notice && (
        <div className="mb-5">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}

      <div className="mb-5 flex gap-2">
        <Button variant={tab === "pending" ? "primary" : "secondary"} onClick={() => setTab("pending")}>
          Menunggu ({items.length})
        </Button>
        <Button variant={tab === "history" ? "primary" : "secondary"} onClick={() => setTab("history")}>
          <History size={16} />
          Riwayat ({history.length})
        </Button>
      </div>

      {error ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : loading ? (
        <Card>
          <LoadingState rows={3} />
        </Card>
      ) : currentList.length === 0 ? (
        <Card>
          <EmptyState
            title={tab === "pending" ? "Tidak ada persetujuan tertunda" : "Belum ada riwayat keputusan"}
            description="Permintaan persetujuan operasional akan muncul di sini."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {currentList.map((item) => (
            <ApprovalCard
              key={item.id}
              item={item}
              disabled={tab === "history"}
              onDone={(status) => {
                setNotice(
                  `Permintaan ${item.ticketNumber} telah ${status === "APPROVED" ? "disetujui" : "ditolak"}.`,
                );
                void load();
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ApprovalCard({
  item,
  disabled,
  onDone,
}: {
  item: Approval;
  disabled: boolean;
  onDone: (status: "APPROVED" | "REJECTED") => void;
}) {
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  async function decide(status: "APPROVED" | "REJECTED", value: Values) {
    setError("");
    try {
      await apiFetch(`/api/head/approvals/${item.id}/decide`, {
        method: "POST",
        body: JSON.stringify({ ...value, status }),
      });
      onDone(status);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Keputusan belum tersimpan.");
    }
  }

  return (
    <Card className="p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <p className="font-mono text-xs font-semibold text-[#7A332A]">{item.ticketNumber}</p>
          <h2 className="mt-1 text-base font-bold text-slate-900">{item.title}</h2>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Pemohon: {item.requester} · {new Date(item.createdAt).toLocaleString("id-ID")}
          </p>
        </div>
        <StatusBadge value={item.status} />
      </div>

      {disabled && item.note && (
        <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          Catatan keputusan: {item.note}
        </p>
      )}

      {!disabled && (
        <form
          onSubmit={handleSubmit((value) => decide("APPROVED", value))}
          className="mt-5 border-t border-slate-100 pt-4"
        >
          <Field label="Catatan keputusan" error={errors.note?.message ?? error}>
            <input {...register("note")} className={inputClass} placeholder="Tuliskan catatan atau alasan persetujuan..." />
          </Field>
          <div className="mt-3 flex gap-2">
            <Button type="submit" loading={isSubmitting}>
              <Check size={16} />
              Setujui
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={isSubmitting}
              onClick={handleSubmit((value) => decide("REJECTED", value))}
            >
              <X size={16} />
              Tolak
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
