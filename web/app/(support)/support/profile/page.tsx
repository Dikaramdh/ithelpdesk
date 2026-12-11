"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { User } from "../../../../lib/types";
import { Button, Card, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle } from "../../../../components/ui";

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
    newPassword: z.string().min(8, "Minimal 8 karakter"),
    confirmPassword: z.string(),
  })
  .refine((v: { newPassword: string; confirmPassword: string }) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi password tidak sama",
  });

const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  phone: z.string().max(30).optional().nullable(),
});

type PasswordValues = z.infer<typeof passwordSchema>;
type ProfileValues = z.infer<typeof profileSchema>;

export default function SupportProfile() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const passwordForm = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });
  const profileForm = useForm<ProfileValues>({ resolver: zodResolver(profileSchema) });

  useEffect(() => {
    void apiFetch<{ data: { user: User } }>("/api/auth/me")
      .then((result) => {
        setUser(result.data.user);
        profileForm.reset({
          name: result.data.user.name,
          phone: result.data.user.phone ?? "",
        });
      })
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Profil belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, [profileForm]);

  async function saveProfile(values: ProfileValues) {
    setSavingProfile(true);
    setError("");
    setNotice("");
    try {
      const result = await apiFetch<{ data: { user: User } }>("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify(values),
      });
      setUser(result.data.user);
      setNotice("Profil teknisi berhasil diperbarui.");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Profil belum dapat diperbarui.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function submitPassword(value: PasswordValues) {
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/auth/change-password", {
        method: "PUT",
        body: JSON.stringify({
          currentPassword: value.currentPassword,
          newPassword: value.newPassword,
        }),
      });
      passwordForm.reset();
      setNotice("Password berhasil diubah.");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Password belum dapat diubah.");
    }
  }

  if (loading) return <Card><LoadingState rows={4} /></Card>;

  return (
    <div>
      <PageTitle
        eyebrow="Pengaturan Akun"
        title="Profil Saya"
        description="Data diri teknisi, nomor kontak aktif, dan keamanan kata sandi akun."
      />

      {error && (
        <div className="mb-5">
          <ErrorState message={error} />
        </div>
      )}
      {notice && (
        <div className="mb-5">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
            <span className="grid h-14 w-14 place-items-center rounded-xl bg-[#6B2D26]/10 text-xl font-bold text-[#6B2D26]">
              {user?.name.slice(0, 1)}
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
              <p className="text-sm text-slate-500">{user?.role.name}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Info label="Email" value={user?.email} />
            <Info label="Nomor Karyawan" value={user?.employeeNumber} />
            <Info label="Departemen" value={user?.department?.name} />
            <Info label="Status Akun" value={user?.status === "ACTIVE" ? "Aktif" : user?.status} />
          </div>

          <form onSubmit={profileForm.handleSubmit(saveProfile)} className="mt-6 space-y-4 border-t border-slate-100 pt-5">
            <Field label="Nama Lengkap" error={profileForm.formState.errors.name?.message}>
              <input {...profileForm.register("name")} className={inputClass} />
            </Field>
            <Field label="Nomor Telepon / WhatsApp" error={profileForm.formState.errors.phone?.message}>
              <input {...profileForm.register("phone")} className={inputClass} placeholder="0812..." />
            </Field>
            <Button type="submit" loading={savingProfile}>
              Simpan Profil
            </Button>
          </form>
        </Card>

        <Card className="h-fit p-6">
          <h2 className="text-base font-bold text-slate-900">Ganti Password</h2>
          <form onSubmit={passwordForm.handleSubmit(submitPassword)} className="mt-5 space-y-4">
            <Field label="Password saat ini" error={passwordForm.formState.errors.currentPassword?.message}>
              <input {...passwordForm.register("currentPassword")} type="password" className={inputClass} />
            </Field>
            <Field label="Password baru" error={passwordForm.formState.errors.newPassword?.message}>
              <input {...passwordForm.register("newPassword")} type="password" className={inputClass} />
            </Field>
            <Field label="Konfirmasi password baru" error={passwordForm.formState.errors.confirmPassword?.message}>
              <input {...passwordForm.register("confirmPassword")} type="password" className={inputClass} />
            </Field>
            <Button type="submit" loading={passwordForm.formState.isSubmitting}>
              Simpan Password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-800">{value ?? "-"}</p>
    </div>
  );
}
