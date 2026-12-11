import type { ButtonHTMLAttributes, ReactNode } from "react";
import { AlertCircle, CheckCircle2, Clock3, Inbox, Loader2, X } from "lucide-react";

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 border-b border-stone-200/80 pb-5 sm:flex-row sm:items-end">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 text-xs font-semibold tracking-wide text-[#7A332A]">{eyebrow}</p>
        )}
        <h1 className="text-balance text-2xl font-bold tracking-tight text-stone-950 sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-stone-500">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-stone-200/90 bg-white ${className}`}>
      {children}
    </section>
  );
}

export function Button({
  children,
  className = "",
  loading,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  const styles = {
    primary: "bg-[#6B2D26] text-white hover:bg-[#54211B] focus-visible:ring-[#6B2D26]/25",
    secondary: "border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 focus-visible:ring-stone-200",
    ghost: "text-stone-600 hover:bg-stone-100 focus-visible:ring-stone-200",
    danger: "bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-200",
  };
  return (
    <button
      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-stone-700">
      <span className="mb-1.5 block text-stone-800">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-stone-400">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-rose-600">{error}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#6B2D26] focus:ring-4 focus:ring-[#6B2D26]/15";

const STATUS_META: Record<string, { label: string; style: string }> = {
  OPEN: { label: "Terbuka", style: "border-[#E8CFC9] bg-[#FBF4F2] text-[#6B2D26]" },
  IN_PROGRESS: { label: "Diproses", style: "border-amber-200 bg-amber-50 text-amber-800" },
  PENDING: { label: "Menunggu", style: "border-stone-200 bg-stone-100 text-stone-700" },
  RESOLVED: { label: "Selesai", style: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  CLOSED: { label: "Ditutup", style: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  CANCELLED: { label: "Dibatalkan", style: "border-rose-200 bg-rose-50 text-rose-800" },
  LOW: { label: "Rendah", style: "border-stone-200 bg-stone-50 text-stone-700" },
  MEDIUM: { label: "Sedang", style: "border-amber-200 bg-amber-50 text-amber-800" },
  HIGH: { label: "Tinggi", style: "border-orange-200 bg-orange-50 text-orange-800" },
  CRITICAL: { label: "Kritis", style: "border-rose-200 bg-rose-50 text-rose-800" },
  APPROVED: { label: "Disetujui", style: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  REJECTED: { label: "Ditolak", style: "border-rose-200 bg-rose-50 text-rose-800" },
  ACKNOWLEDGED: { label: "Ditinjau", style: "border-amber-200 bg-amber-50 text-amber-800" },
  COMPLETED: { label: "Selesai", style: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  ACTIVE: { label: "Aktif", style: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  INACTIVE: { label: "Nonaktif", style: "border-stone-200 bg-stone-100 text-stone-600" },
  AVAILABLE: { label: "Tersedia", style: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  ASSIGNED: { label: "Digunakan", style: "border-[#E8CFC9] bg-[#FBF4F2] text-[#6B2D26]" },
  MAINTENANCE: { label: "Perawatan", style: "border-amber-200 bg-amber-50 text-amber-800" },
  RETIRED: { label: "Pensiun", style: "border-stone-200 bg-stone-100 text-stone-600" },
};

export function StatusBadge({ value }: { value: string }) {
  const meta = STATUS_META[value] ?? {
    label: value.replaceAll("_", " "),
    style: "border-stone-200 bg-stone-50 text-stone-700",
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${meta.style}`}
    >
      {meta.label}
    </span>
  );
}

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" aria-busy="true" aria-label="Memuat data">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 rounded-lg border border-stone-100 bg-stone-50/70 px-4 py-3">
          <div className="space-y-2 flex-1">
            <div className="h-3 w-24 animate-pulse rounded bg-stone-200" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-stone-200" />
          </div>
          <div className="h-6 w-20 animate-pulse rounded bg-stone-200" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-stone-500">
        <Inbox size={20} />
      </div>
      <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-stone-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
      <div className="flex items-start gap-2.5">
        <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-600" />
        <span>{message}</span>
      </div>
      {retry && (
        <button onClick={retry} className="shrink-0 text-xs font-semibold text-rose-700 underline hover:text-rose-900">
          Coba lagi
        </button>
      )}
    </div>
  );
}

export function NoticeBanner({ message, onClose }: { message: string; onClose?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
      <div className="flex items-center gap-2">
        <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button onClick={onClose} className="rounded p-1 text-emerald-700 hover:bg-emerald-100" aria-label="Tutup pemberitahuan">
          <X size={15} />
        </button>
      )}
    </div>
  );
}

export function SlaLabel({ dueAt, status }: { dueAt?: string | null; status?: string }) {
  if (!dueAt) return <span className="text-xs text-stone-400">Tanpa SLA</span>;
  if (status === "RESOLVED" || status === "CLOSED") {
    return <span className="text-xs font-medium text-emerald-700 tabular-nums">Selesai</span>;
  }
  const hours = Math.round((new Date(dueAt).getTime() - Date.now()) / 3600000);
  if (hours <= 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 tabular-nums">
        <Clock3 size={13} />
        Lewat SLA
      </span>
    );
  }
  const text = hours >= 24 ? `${Math.floor(hours / 24)} hari lagi` : `${hours} jam lagi`;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${hours <= 4 ? "text-amber-700" : "text-stone-600"}`}>
      <Clock3 size={13} />
      {text}
    </span>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Lanjutkan",
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-stone-950/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xl">
        <h2 className="text-base font-bold text-stone-950">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">{description}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
            Batal
          </Button>
          <Button type="button" variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
