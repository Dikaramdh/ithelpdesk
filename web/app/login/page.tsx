"use client";

import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, KeyRound, LockKeyhole, Mail } from "lucide-react";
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

  return (
    <main className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-[1fr_480px]">
      <div className="hidden flex-col justify-between border-r border-slate-200 bg-[#0F172A] p-12 text-white lg:flex">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white">
          <ArrowLeft size={16} />
          Kembali ke Beranda
        </Link>

        <div className="max-w-md">
          <p className="text-xs font-semibold tracking-wide text-blue-300">Jagat Satwa Nusantara</p>
          <h1 className="mt-3 text-balance text-3xl font-bold leading-tight">
            Portal terpadu layanan dukungan IT dan manajemen operasional.
          </h1>
          <p className="mt-4 text-sm leading-6 text-slate-300">
            Laporkan gangguan teknis, lacak waktu penyelesaian SLA, kelola eskalasi, dan akses panduan mandiri sesuai peran akun Anda.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} Jagat Satwa Nusantara
        </p>
      </div>

      <div className="flex flex-col justify-center px-6 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">
              <ArrowLeft size={15} />
              Beranda
            </Link>
            <span className="text-sm font-bold text-slate-950">Jagat Satwa</span>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              {mode === "login" ? "Masuk ke IT Helpdesk" : mode === "forgot" ? "Pemulihan Akun" : "Atur Password Baru"}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === "login"
                ? "Gunakan kredensial akun perusahaan Anda."
                : mode === "forgot"
                  ? "Masukkan email terdaftar untuk mendapatkan kode pemulihan."
                  : "Masukkan kode pemulihan dan password baru Anda."}
            </p>
          </div>

          <div className="space-y-4">
            {error && <ErrorState message={error} />}
            {notice && <NoticeBanner message={notice} onClose={() => setNotice("")} />}
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
            {mode === "login" && (
              <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                <Field label="Email" error={loginForm.formState.errors.email?.message}>
                  <div className="relative">
                    <Mail size={16} className="pointer-events-none absolute left-3.5 top-3 text-slate-400" />
                    <input
                      {...loginForm.register("email")}
                      type="email"
                      className={`${inputClass} pl-10`}
                      placeholder="nama@jagatsatwa.id"
                    />
                  </div>
                </Field>

                <Field label="Password" error={loginForm.formState.errors.password?.message}>
                  <div className="relative">
                    <LockKeyhole size={16} className="pointer-events-none absolute left-3.5 top-3 text-slate-400" />
                    <input
                      {...loginForm.register("password")}
                      type={showPassword ? "text" : "password"}
                      className={`${inputClass} pl-10 pr-10`}
                      placeholder="Masukkan password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </Field>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setNotice("");
                      setMode("forgot");
                    }}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Lupa password?
                  </button>
                </div>

                <Button type="submit" loading={loginForm.formState.isSubmitting} className="w-full">
                  Masuk
                </Button>
              </form>
            )}

            {mode === "forgot" && (
              <form onSubmit={forgotForm.handleSubmit(onForgot)} className="space-y-4">
                <Field label="Email Terdaftar" error={forgotForm.formState.errors.email?.message}>
                  <div className="relative">
                    <Mail size={16} className="pointer-events-none absolute left-3.5 top-3 text-slate-400" />
                    <input
                      {...forgotForm.register("email")}
                      type="email"
                      className={`${inputClass} pl-10`}
                      placeholder="nama@jagatsatwa.id"
                    />
                  </div>
                </Field>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={() => setMode("login")} className="flex-1">
                    Kembali
                  </Button>
                  <Button type="submit" loading={forgotForm.formState.isSubmitting} className="flex-1">
                    Kirim Kode
                  </Button>
                </div>
              </form>
            )}

            {mode === "reset" && (
              <form onSubmit={resetForm.handleSubmit(onReset)} className="space-y-4">
                <Field label="Kode Pemulihan" error={resetForm.formState.errors.token?.message}>
                  <div className="relative">
                    <KeyRound size={16} className="pointer-events-none absolute left-3.5 top-3 text-slate-400" />
                    <input {...resetForm.register("token")} className={`${inputClass} pl-10 font-mono`} placeholder="JSN-123456" />
                  </div>
                </Field>
                <Field label="Password Baru" error={resetForm.formState.errors.newPassword?.message}>
                  <input {...resetForm.register("newPassword")} type="password" className={inputClass} placeholder="Minimal 8 karakter" />
                </Field>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={() => setMode("login")} className="flex-1">
                    Batal
                  </Button>
                  <Button type="submit" loading={resetForm.formState.isSubmitting} className="flex-1">
                    Simpan Password
                  </Button>
                </div>
              </form>
            )}
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-700">Akses Cepat Uji Coba Peran</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Klik salah satu peran untuk mengisi email &amp; password demo.</p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {demoAccounts.map((acc) => {
                const isSelected = selectedRoleCode === acc.code;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc.code, acc.email)}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? "border-blue-500 bg-blue-50"
                        : "border-slate-200 bg-slate-50 hover:border-blue-300 hover:bg-blue-50/60"
                    }`}
                  >
                    <span className="block text-xs font-semibold text-slate-900">{acc.role}</span>
                    <span className="block truncate font-mono text-[11px] text-slate-500">{acc.email}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
