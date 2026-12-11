"use client";

import Link from "next/link";
import { Bell, CheckCheck, MessageCircle, ShieldAlert, TicketCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Notification } from "../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageTitle } from "../../../../components/ui";

export default function SupportNotifications() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ data: { notifications: Notification[] } }>("/api/notifications");
      setItems(result.data.notifications);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Notifikasi belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function read(id?: string) {
    try {
      await apiFetch(id ? `/api/notifications/${id}/read` : "/api/notifications/read-all", {
        method: "POST",
      });
      setItems((current) =>
        current.map((item) =>
          id && item.id !== id ? item : { ...item, readAt: new Date().toISOString() },
        ),
      );
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal memperbarui status notifikasi.");
    }
  }

  return (
    <div>
      <PageTitle
        eyebrow="Pusat Informasi"
        title="Notifikasi"
        description="Penugasan tiket baru, komentar pelapor, peringatan SLA, dan arahan eskalasi."
        action={
          items.some((i) => !i.readAt) ? (
            <Button variant="secondary" onClick={() => void read()}>
              <CheckCheck size={16} />
              Tandai semua dibaca
            </Button>
          ) : undefined
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorState message={error} retry={() => void load()} />
        </div>
      )}

      {loading ? (
        <Card>
          <LoadingState rows={4} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Tidak ada notifikasi" description="Pembaruan pekerjaan akan muncul di sini." />
        </Card>
      ) : (
        <Card>
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div key={item.id} className={`flex gap-4 p-5 ${item.readAt ? "" : "bg-[#FBF4F2]/60"}`}>
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                    item.readAt
                      ? "border-stone-200 bg-stone-50 text-stone-500"
                      : "border-[#E8CFC9] bg-[#FBF4F2] text-[#7A332A]"
                  }`}
                >
                  {item.type.includes("ESCAL") ? (
                    <ShieldAlert size={18} />
                  ) : item.type.includes("COMMENT") ? (
                    <MessageCircle size={18} />
                  ) : item.type.includes("TICKET") ? (
                    <TicketCheck size={18} />
                  ) : (
                    <Bell size={18} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col justify-between gap-1 sm:flex-row">
                    <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
                    <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                      {new Date(item.createdAt).toLocaleString("id-ID")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                  {item.ticketId && (
                    <Link
                      href={`/support/tickets/${item.ticketId}`}
                      className="mt-2 inline-block text-xs font-semibold text-[#7A332A] hover:underline"
                    >
                      Buka tiket
                    </Link>
                  )}
                </div>
                {!item.readAt && (
                  <button
                    onClick={() => void read(item.id)}
                    className="self-start text-xs font-semibold text-[#7A332A] hover:underline"
                  >
                    Tandai dibaca
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
