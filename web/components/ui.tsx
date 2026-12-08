import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

export function PageTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div>{eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-blue-700">{eyebrow}</p>}<h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>{description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}</div>{action}</div>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) { return <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</section>; }
export function Button({ children, className = "", loading, variant = "primary", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  const styles = { primary: "bg-[#1E3A8A] text-white hover:bg-blue-900", secondary: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50", ghost: "text-slate-600 hover:bg-slate-100", danger: "bg-rose-600 text-white hover:bg-rose-700" };
  return <button className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`} disabled={loading || props.disabled} {...props}>{loading && <Loader2 size={16} className="animate-spin" />}{children}</button>;
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) { return <label className="block text-sm font-medium text-slate-700"><span className="mb-2 block">{label}</span>{children}{error && <span className="mt-1 block text-xs font-normal text-rose-600">{error}</span>}</label>; }
export const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-4 focus:ring-blue-100";
export function StatusBadge({ value }: { value: string }) { const tone = value === "RESOLVED" || value === "CLOSED" ? "bg-emerald-50 text-emerald-700" : value === "CRITICAL" || value === "CANCELLED" ? "bg-rose-50 text-rose-700" : value === "IN_PROGRESS" || value === "HIGH" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"; return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{value.replaceAll("_", " ")}</span>; }
export function LoadingState() { return <div className="flex min-h-48 items-center justify-center text-sm text-slate-500"><Loader2 className="mr-2 animate-spin" size={18} />Memuat data...</div>; }
export function EmptyState({ title, description }: { title: string; description: string }) { return <div className="flex min-h-48 flex-col items-center justify-center px-6 text-center"><div className="mb-3 rounded-full bg-blue-50 p-3 text-blue-700">✦</div><h3 className="font-semibold text-slate-900">{title}</h3><p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p></div>; }
export function ErrorState({ message, retry }: { message: string; retry?: () => void }) { return <div className="rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">{message}{retry && <button onClick={retry} className="ml-2 font-bold underline">Coba lagi</button>}</div>; }
