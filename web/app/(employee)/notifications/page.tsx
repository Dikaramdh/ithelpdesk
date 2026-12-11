"use client";

import Link from "next/link";
import { Bell, CheckCheck, MessageCircle, TicketCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../lib/api";
import type { Notification } from "../../../lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageTitle } from "../../../components/ui";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ data: { notifications: Notification[] } }>("/api/notifications");
      setNotifications(result.data.notifications);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Notifikasi belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function markRead(id?: string) {
    try {
      await apiFetch(id ? `/api/notifications/${id}/read` : "/api/notifications/read-all", {
        method: "POST",
      });
      setNotifications((current) =>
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
        description="Perubahan status, balasan teknisi, dan aktivitas tiket Anda."
        action={
          notifications.some((n) => !n.readAt) ? (
            <Button variant="secondary" onClick={() => void markRead()}>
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
      ) : notifications.length === 0 ? (
        <Card>
          <EmptyState
            title="Tidak ada notifikasi"
            description="Pembaruan terbaru terkait tiket Anda akan muncul di halaman ini."
          />
        </Card>
      ) : (
        <Card>
          <div className="divide-y divide-slate-100">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={`flex gap-4 p-5 transition-colors ${notification.readAt ? "" : "bg-[#FBF4F2]/60"}`}
              >
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                    notification.readAt
                      ? "border-stone-200 bg-stone-50 text-stone-500"
                      : "border-[#E8CFC9] bg-[#FBF4F2] text-[#7A332A]"
                  }`}
                >
                  {notification.type.includes("COMMENT") ? (
                    <MessageCircle size={18} />
                  ) : notification.type.includes("TICKET") ? (
                    <TicketCheck size={18} />
                  ) : (
                    <Bell size={18} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col justify-between gap-1 sm:flex-row">
                    <h2 className="text-sm font-semibold text-slate-900">{notification.title}</h2>
                    <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                      {new Date(notification.createdAt).toLocaleString("id-ID")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{notification.message}</p>
                  {notification.ticketId && (
                    <Link
                      href={`/tickets/${notification.ticketId}`}
                      className="mt-2 inline-block text-xs font-semibold text-[#7A332A] hover:underline"
                    >
                      Buka tiket
                    </Link>
                  )}
                </div>
                {!notification.readAt && (
                  <button
                    onClick={() => void markRead(notification.id)}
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
