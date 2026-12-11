"use client";

import { Bell, LockKeyhole, Save, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../lib/api";
import type { NotificationPreferences, User } from "../../../lib/types";
import {
  Button,
  Card,
  ErrorState,
  Field,
  LoadingState,
  NoticeBanner,
  PageTitle,
  inputClass,
} from "../../../components/ui";

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
    newPassword: z.string().min(8, "Minimal 8 karakter"),
    confirmPassword: z.string(),
  })
  .refine((value: { newPassword: string; confirmPassword: string }) => value.newPassword === value.confirmPassword, {
    message: "Konfirmasi password tidak sama",
    path: ["confirmPassword"],
  });

const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  phone: z.string().trim().max(30).optional(),
});

type PasswordForm = z.infer<typeof passwordSchema>;
type ProfileForm = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [savingPref, setSavingPref] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    ticket: true,
    comment: true,
    finished: true,
  });

  const passwordForm = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });
  const profileForm = useForm<ProfileForm>({ resolver: zodResolver(profileSchema) });

  useEffect(() => {
    void apiFetch<{ data: { user: User } }>("/api/auth/me")
      .then((result) => {
        const u = result.data.user;
        setUser(u);
        profileForm.reset({ name: u.name, phone: u.phone ?? "" });
        if (u.notificationPreferences) setPreferences(u.notificationPreferences);
      })
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Profil belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, [profileForm]);

  async function saveProfile(values: ProfileForm) {
    setError("");
    setMessage("");
    try {
      const result = await apiFetch<{ data: { user: User } }>("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify({ name: values.name, phone: values.phone || null }),
      });
      setUser(result.data.user);
      setMessage("Data profil berhasil diperbarui.");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Profil belum dapat diperbarui.");
    }
  }

  async function togglePreference(key: keyof NotificationPreferences) {
    const next = { ...preferences, [key]: !preferences[key] };
    setPreferences(next);
    setSavingPref(true);
    setError("");
    try {
      await apiFetch("/api/auth/preferences", {
        method: "PUT",
        body: JSON.stringify(next),
      });
      setMessage("Preferensi notifikasi disimpan.");
    } catch (reason) {
      setPreferences(preferences);
      setError(reason instanceof ApiError ? reason.message : "Preferensi gagal disimpan.");
    } finally {
      setSavingPref(false);
    }
  }

  async function changePassword(values: PasswordForm) {
    setError("");
    setMessage("");
    try {
      await apiFetch("/api/auth/change-password", {
        method: "PUT",
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      });
      passwordForm.reset();
      setMessage("Password berhasil diubah. Silakan login kembali.");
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
        description="Kelola informasi kontak, keamanan password, dan preferensi notifikasi Anda."
      />
      {error && <div className="mb-5"><ErrorState message={error} /></div>}
      {message && <div className="mb-5"><NoticeBanner message={message} onClose={() => setMessage("")} /></div>}

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <Card className="p-6">
          <div className="flex items-center gap-4 border-b border-slate-200 pb-6">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[#6B2D26]/10 text-xl font-bold text-[#6B2D26]">
              {user?.name.slice(0, 1)}
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-950">{user?.name}</h2>
              <p className="text-xs text-slate-500">
                {user?.role.name} · {user?.department?.name ?? "Unit Operasional"}
              </p>
            </div>
          </div>

          <form onSubmit={profileForm.handleSubmit(saveProfile)} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama Lengkap" error={profileForm.formState.errors.name?.message}>
                <input {...profileForm.register("name")} className={inputClass} />
              </Field>
              <Field label="Nomor Telepon" error={profileForm.formState.errors.phone?.message}>
                <input {...profileForm.register("phone")} className={inputClass} placeholder="+62 812-xxxx-xxxx" />
              </Field>
            </div>

            <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <Info label="Email" value={user?.email} />
              <Info label="Nomor Karyawan" value={user?.employeeNumber} />
              <Info label="Departemen" value={user?.department?.name} />
            </div>

            <div className="pt-2">
              <Button type="submit" loading={profileForm.formState.isSubmitting}>
                <UserRound size={15} />
                Simpan Profil
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
              <LockKeyhole size={16} className="text-[#7A332A]" />
              Ganti Password
            </h2>
            <form onSubmit={passwordForm.handleSubmit(changePassword)} className="mt-4 space-y-4">
              <Field label="Password Saat Ini" error={passwordForm.formState.errors.currentPassword?.message}>
                <input {...passwordForm.register("currentPassword")} type="password" className={inputClass} />
              </Field>
              <Field label="Password Baru" error={passwordForm.formState.errors.newPassword?.message}>
                <input {...passwordForm.register("newPassword")} type="password" className={inputClass} />
              </Field>
              <Field label="Konfirmasi Password" error={passwordForm.formState.errors.confirmPassword?.message}>
                <input {...passwordForm.register("confirmPassword")} type="password" className={inputClass} />
              </Field>
              <Button type="submit" loading={passwordForm.formState.isSubmitting}>
                <Save size={15} />
                Simpan Password
              </Button>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
              <Bell size={16} className="text-[#7A332A]" />
              Preferensi Notifikasi
            </h2>
            <div className="mt-4 space-y-2.5">
              {(
                [
                  ["ticket", "Pembaruan status tiket"],
                  ["comment", "Komentar baru dari teknisi"],
                  ["finished", "Tiket ditandai selesai"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm"
                >
                  <span className="text-slate-700">{label}</span>
                  <input
                    type="checkbox"
                    disabled={savingPref}
                    checked={preferences[key]}
                    onChange={() => void togglePreference(key)}
                    className="h-4 w-4 accent-[#6B2D26]"
                  />
                </label>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-slate-900">{value ?? "-"}</p>
    </div>
  );
}
