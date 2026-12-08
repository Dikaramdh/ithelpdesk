"use client";

import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Headphones, KeyRound, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../lib/api";
import { Button, ErrorState, Field, NoticeBanner, inputClass } from "../../components/ui";

const loginSchema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

const forgotSchema = z.object({
  email: z.string().email("Email tidak valid"),
});

const resetSchema = z.object({
  token: z.string().min(4, "Kode pemulihan wajib diisi"),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter"),
});

type LoginValues = z.infer<typeof loginSchema>;
type ForgotValues = z.infer<typeof forgotSchema>;
type ResetValues = z.infer<typeof resetSchema>;

const demoAccounts = [
  { code: "EMPLOYEE", role: "Karyawan", email: "budi.santoso@jagatsatwa.id" },
  { code: "IT_SUPPORT", role: "IT Support", email: "rina.kurnia@jagatsatwa.id" },
  { code: "HEAD_IT", role: "Head IT", email: "maya.lestari@jagatsatwa.id" },
  { code: "SUPERADMIN", role: "Superadmin", email: "admin@jagatsatwa.id" },
];

function BrandLogo({ size = "md" }: { size?: "sm" | "md" }) {
  const boxClass = size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-lg";
  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-slate-200/20 bg-[#0F172A] ${boxClass}`}
    >
      <div className="absolute inset-0 flex items-center justify-center bg-[#1E3A8A] text-white">
        <ShieldCheck size={size === "sm" ? 16 : 18} />
      </div>
      <img
        src="/images/login_brand_mark_1796733143782.jpg"
        alt="Logo Jagat Satwa IT Helpdesk"
        referrerPolicy="no-referrer"
        className="relative z-10 h-full w-full object-cover"
      />
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "forgot" | "reset">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRoleCode, setSelectedRoleCode] = useState<string>("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loginForm = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const forgotForm = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema) });
  const resetForm = useForm<ResetValues>({ resolver: zodResolver(resetSchema) });

  useEffect(() => {
    const roleParam = new URLSearchParams(window.location.search).get("role")?.toUpperCase();
    if (!roleParam) return;
    const match = demoAccounts.find((item) => item.code === roleParam);
    if (match) {
      setSelectedRoleCode(match.code);
      loginForm.setValue("email", match.email);
      loginForm.setValue("password", "kudacukey221");
    }
  }, [loginForm]);

  async function onLogin(values: LoginValues) {
    setError("");
    setNotice("");
    try {
      const result = await apiFetch<{ data: { user: { role: { code: string } } } }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      const destinations: Record<string, string> = {
        IT_SUPPORT: "/support/dashboard",
        HEAD_IT: "/head/dashboard",
        SUPERADMIN: "/admin/dashboard",
        EMPLOYEE: "/dashboard",
      };
      router.push(destinations[result.data.user.role.code] ?? "/dashboard");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Login belum dapat dilakukan.");
    }
  }

  async function onForgot(values: ForgotValues) {
    setError("");
    setNotice("");
    try {
      const result = await apiFetch<{ data: { message: string; previewCode?: string } }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(values),
      });
      const codeHint = result.data.previewCode ? ` Kode pemulihan Anda: ${result.data.previewCode}` : "";
      setNotice(`${result.data.message}${codeHint}`);
      if (result.data.previewCode) {
        resetForm.setValue("token", result.data.previewCode);
      }
      setMode("reset");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Permintaan pemulihan gagal.");
    }
  }

  async function onReset(values: ResetValues) {
    setError("");
    setNotice("");
    try {
      const result = await apiFetch<{ data: { message: string } }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setNotice(result.data.message);
      resetForm.reset();
      setMode("login");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Reset password gagal.");
    }
  }

  function fillDemo(code: string, email: string) {
    setMode("login");
    setError("");
    setSelectedRoleCode(code);
    loginForm.setValue("email", email, { shouldValidate: true });
    loginForm.setValue("password", "kudacukey221", { shouldValidate: true });
  }

  const activeDemoRole = demoAccounts.find((acc) => acc.code === selectedRoleCode);

  return (
    <main className="grid min-h-screen bg-[#F8FAFC] text-slate-900 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="hidden flex-col justify-between border-r border-slate-200 bg-[#0F172A] p-10 text-white lg:flex xl:p-14">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-3 whitespace-nowrap">
            <BrandLogo />
            <span className="text-base font-bold tracking-tight text-white">Jagat Satwa</span>
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-slate-300 transition-colors hover:text-white"
          >
            <ArrowLeft size={14} />
            Beranda
          </Link>
        </div>

        <div className="my-auto py-8">
          <div className="relative aspect-[4/3] w-full max-w-xl overflow-hidden rounded-xl border border-white/10 bg-slate-900">
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-[#1E3A8A]/70 to-slate-900 p-8 text-white">
              <Headphones size={34} className="text-blue-200" />
              <p className="mt-3 text-sm font-semibold text-slate-100">Pusat Operasi IT Jagat Satwa</p>
            </div>
            <img
              src="/images/login_workspace_visual_1796733145755.jpg"
              alt="Ruang kerja operasional IT Helpdesk Jagat Satwa Nusantara"
              referrerPolicy="no-referrer"
              className="relative z-10 h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#0F172A]/80 via-[#0F172A]/10 to-transparent"
            />
          </div>

          <div className="mt-7 max-w-lg">
            <p className="text-xs font-semibold tracking-wide text-blue-300">
              Portal Layanan Teknologi Informasi
            </p>
            <h1 className="mt-2.5 text-balance text-2xl font-bold leading-snug tracking-tight text-white xl:text-3xl">
              Satu ruang kerja untuk penanganan kendala IT yang cepat dan terukur.
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Laporkan gangguan teknis, pantau target waktu SLA, kelola eskalasi tim, dan akses panduan mandiri sesuai peran Anda.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} Jagat Satwa Nusantara</span>
          <span className="tabular-nums">Respon Kritis 15 Menit · 4 Portal Peran</span>
        </div>
      </section>

      <section className="flex flex-col justify-center px-5 py-8 sm:px-10">
        <div className="mx-auto w-full max-w-[420px]">
          <div className="mb-8 flex items-center justify-between gap-4 lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2.5 whitespace-nowrap">
              <BrandLogo size="sm" />
              <span className="text-sm font-bold tracking-tight text-slate-950">Jagat Satwa</span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950"
            >
              <ArrowLeft size={14} />
              Beranda
            </Link>
          </div>

          <div className="mb-6">
            <div className="mb-4 hidden items-center gap-2.5 lg:flex">
              <BrandLogo size="sm" />
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-900">IT Helpdesk</span>
                <span aria-hidden="true">·</span>
                <span>Jagat Satwa Nusantara</span>
              </div>
            </div>

            <h2 className="text-balance text-2xl font-bold tracking-tight text-slate-950">
              {mode === "login"
                ? "Masuk ke Portal"
                : mode === "forgot"
                  ? "Pemulihan Akun"
                  : "Atur Password Baru"}
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-500">
              {mode === "login"
                ? "Masukkan kredensial perusahaan atau pilih peran uji coba di bawah."
                : mode === "forgot"
                  ? "Masukkan email terdaftar untuk mendapatkan kode pemulihan."
                  : "Masukkan kode pemulihan dan buat password baru Anda."}
            </p>
          </div>

          {(error || notice) && (
            <div className="mb-5 space-y-3">
              {error && <ErrorState message={error} />}
              {notice && <NoticeBanner message={notice} onClose={() => setNotice("")} />}
            </div>
          )}

          <div className="rounded-xl border border-slate-200/90 bg-white p-6 sm:p-7">
            <div key={mode} className="animate-js-panel-enter">
              {mode === "login" && (
                <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-600">Isi cepat akun demo</span>
                      {activeDemoRole && (
                        <span className="truncate font-mono text-[11px] text-slate-400">
                          {activeDemoRole.email}
                        </span>
                      )}
                    </div>
                    <div
                      role="group"
                      aria-label="Pilih peran demo"
                      className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1 sm:grid-cols-4"
                    >
                      {demoAccounts.map((acc) => {
                        const isSelected = selectedRoleCode === acc.code;
                        return (
                          <button
                            key={acc.code}
                            type="button"
                            onClick={() => fillDemo(acc.code, acc.email)}
                            className={`min-h-9 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-all ${
                              isSelected
                                ? "bg-white font-semibold text-slate-950 shadow-sm"
                                : "text-slate-600 hover:text-slate-950"
                            }`}
                          >
                            {acc.role}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-4 space-y-4">
                    <Field label="Email" error={loginForm.formState.errors.email?.message}>
                      <div className="relative">
                        <Mail size={16} className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400" />
                        <input
                          {...loginForm.register("email")}
                          type="email"
                          autoComplete="email"
                          className={`${inputClass} min-h-11 pl-10`}
                          placeholder="nama@jagatsatwa.id"
                        />
                      </div>
                    </Field>

                    <Field label="Password" error={loginForm.formState.errors.password?.message}>
                      <div className="relative">
                        <LockKeyhole size={16} className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400" />
                        <input
                          {...loginForm.register("password")}
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          className={`${inputClass} min-h-11 pl-10 pr-11`}
                          placeholder="Masukkan password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2 top-1.5 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                          aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </Field>
                  </div>

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setNotice("");
                        setMode("forgot");
                      }}
                      className="min-h-8 text-xs font-semibold text-blue-700 transition-colors hover:text-blue-900 hover:underline"
                    >
                      Lupa password?
                    </button>
                  </div>

                  <Button type="submit" loading={loginForm.formState.isSubmitting} className="min-h-11 w-full">
                    {activeDemoRole ? `Masuk sebagai ${activeDemoRole.role}` : "Masuk ke Portal"}
                  </Button>
                </form>
              )}

              {mode === "forgot" && (
                <form onSubmit={forgotForm.handleSubmit(onForgot)} className="space-y-4">
                  <Field label="Email Terdaftar" error={forgotForm.formState.errors.email?.message}>
                    <div className="relative">
                      <Mail size={16} className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400" />
                      <input
                        {...forgotForm.register("email")}
                        type="email"
                        autoComplete="email"
                        className={`${inputClass} min-h-11 pl-10`}
                        placeholder="nama@jagatsatwa.id"
                      />
                    </div>
                  </Field>
                  <div className="flex gap-2.5 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setError("");
                        setMode("login");
                      }}
                      className="min-h-11 flex-1"
                    >
                      Kembali
                    </Button>
                    <Button type="submit" loading={forgotForm.formState.isSubmitting} className="min-h-11 flex-1">
                      Kirim Kode
                    </Button>
                  </div>
                </form>
              )}

              {mode === "reset" && (
                <form onSubmit={resetForm.handleSubmit(onReset)} className="space-y-4">
                  <Field label="Kode Pemulihan" error={resetForm.formState.errors.token?.message}>
                    <div className="relative">
                      <KeyRound size={16} className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400" />
                      <input
                        {...resetForm.register("token")}
                        className={`${inputClass} min-h-11 pl-10 font-mono`}
                        placeholder="JSN-123456"
                      />
                    </div>
                  </Field>
                  <Field label="Password Baru" error={resetForm.formState.errors.newPassword?.message}>
                    <input
                      {...resetForm.register("newPassword")}
                      type="password"
                      autoComplete="new-password"
                      className={`${inputClass} min-h-11`}
                      placeholder="Minimal 8 karakter"
                    />
                  </Field>
                  <div className="flex gap-2.5 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setError("");
                        setMode("login");
                      }}
                      className="min-h-11 flex-1"
                    >
                      Batal
                    </Button>
                    <Button type="submit" loading={resetForm.formState.isSubmitting} className="min-h-11 flex-1">
                      Simpan Password
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>

          <p className="mt-6 text-center text-xs leading-5 text-slate-500">
            Mengalami kendala akses? Hubungi tim IT Support atau Superadmin unit Anda.
          </p>
        </div>
      </section>
    </main>
  );
}
