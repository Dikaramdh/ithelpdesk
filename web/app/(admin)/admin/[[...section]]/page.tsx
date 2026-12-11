"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCheck, GitMerge, Plus, ShieldAlert, X } from "lucide-react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Asset, User } from "../../../../lib/types";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle, StatusBadge } from "../../../../components/ui";

const userSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  email: z.string().trim().email("Email tidak valid"),
  employeeNumber: z.string().trim().min(2, "Nomor karyawan minimal 2 karakter"),
  roleCode: z.enum(["EMPLOYEE", "IT_SUPPORT", "HEAD_IT", "SUPERADMIN"]),
  departmentId: z.string().uuid("Pilih departemen"),
});
type UserValues = z.infer<typeof userSchema>;

const workflowSchema = z.object({
  name: z.string().trim().min(3, "Nama aturan minimal 3 karakter"),
  trigger: z.enum(["TICKET_CREATED", "STATUS_CHANGED", "PRIORITY_CHANGED", "SLA_BREACHED"]),
  action: z.enum(["ASSIGN_CATEGORY", "ESCALATE", "NOTIFY", "SET_PRIORITY"]),
  priority: z.enum(["", "LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
});
type WorkflowValues = z.infer<typeof workflowSchema>;

const assetSchema = z.object({
  assetTag: z.string().trim().min(3, "Tag aset minimal 3 karakter"),
  name: z.string().trim().min(2, "Nama perangkat wajib diisi"),
  type: z.string().trim().min(2, "Jenis perangkat wajib diisi"),
  serialNumber: z.string().optional(),
  warrantyUntil: z.string().optional(),
  custodianId: z.string().optional(),
  status: z.enum(["AVAILABLE", "ASSIGNED", "MAINTENANCE", "RETIRED"]),
});
type AssetValues = z.infer<typeof assetSchema>;

export default function AdminPage() {
  const params = useParams<{ section?: string[] }>();
  const section = params.section?.[0] ?? "dashboard";
  const views: Record<string, React.ReactNode> = {
    dashboard: <Dashboard />,
    users: <Users />,
    permissions: <Permissions />,
    tickets: <Tickets />,
    sla: <Sla />,
    workflows: <Workflows />,
    templates: <Templates />,
    integrations: <Integrations />,
    assets: <Assets />,
    audit: <Audit />,
    backup: <Backup />,
    settings: <SettingsPage />,
    reports: <Reports />,
    notifications: <Notifications />,
    profile: <Profile />,
  };
  return views[section] ?? <Dashboard />;
}

function useAdminData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ data: T }>(path);
      setData(result.data);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Data belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, [path]);
  return { data, loading, error, load, setError };
}

function Frame({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <>
      <PageTitle eyebrow="Superadmin" title={title} description={description} action={action} />
      {children}
    </>
  );
}

function LoadingOrError({ loading, error, retry }: { loading: boolean; error: string; retry?: () => void }) {
  if (loading) return <Card><LoadingState rows={4} /></Card>;
  return error ? <div className="mb-4"><ErrorState message={error} retry={retry} /></div> : null;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-950">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup dialog"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Dashboard() {
  const { data, loading, error, load } = useAdminData<{
    stats: {
      totalUsers: number;
      activeUsers: number;
      totalTickets: number;
      systemStatus: string;
      lastBackup: string | null;
    };
    activity: { action: string; actor: string; createdAt: string }[];
    trend: { date: string; total: number }[];
  }>("/api/admin/dashboard");

  return (
    <Frame title="Dashboard Sistem" description="Ringkasan kesehatan platform, statistik pengguna, dan log aktivitas administrasi.">
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Stat label="Total Pengguna" value={data.stats.totalUsers} />
            <Stat label="Pengguna Aktif" value={data.stats.activeUsers} />
            <Stat label="Total Tiket" value={data.stats.totalTickets} />
            <Stat label="Status Sistem" value={data.stats.systemStatus} />
            <Stat
              label="Backup Terakhir"
              value={data.stats.lastBackup ? new Date(data.stats.lastBackup).toLocaleDateString("id-ID") : "Belum ada"}
            />
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-base font-bold text-slate-900">Tren Aktivitas Sistem</h2>
              <div className="mt-5 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.trend}>
                    <CartesianGrid vertical={false} stroke="#e7e5e4" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="total" name="Aktivitas" stroke="#6B2D26" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">Aktivitas Terbaru</h2>
              </div>
              {data.activity.length ? (
                <div className="divide-y divide-slate-100">
                  {data.activity.map((item, index) => (
                    <div key={index} className="px-5 py-3.5">
                      <p className="font-mono text-xs font-semibold text-slate-900">{item.action}</p>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {item.actor} · {new Date(item.createdAt).toLocaleString("id-ID")}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="Belum ada aktivitas" description="Aktivitas audit akan muncul setelah konfigurasi digunakan." />
              )}
            </Card>
          </div>
        </>
      )}
    </Frame>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-[#6B2D26] tabular-nums">{value}</p>
    </Card>
  );
}

function Users() {
  const { data, loading, error, load, setError } = useAdminData<{
    users: User[];
    roles: { code: string; name: string }[];
    departments: { id: string; code: string; name: string }[];
  }>("/api/admin/users");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(false);
  const [selected, setSelected] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<User | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserValues>({
    resolver: zodResolver(userSchema),
  });

  const rows = useMemo(
    () =>
      data?.users.filter((user) =>
        `${user.name} ${user.email} ${user.employeeNumber}`.toLowerCase().includes(query.toLowerCase()),
      ) ?? [],
    [data, query],
  );

  async function save(value: UserValues) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(selected ? `/api/admin/users/${selected.id}` : "/api/admin/users", {
        method: selected ? "PUT" : "POST",
        body: JSON.stringify(value),
      });
      setModal(false);
      reset();
      setNotice(selected ? `Data pengguna ${value.name} diperbarui.` : `Pengguna ${value.name} berhasil ditambahkan.`);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Pengguna belum dapat disimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function action(id: string, actionName: string, label: string) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/admin/users/${id}/${actionName}`, { method: "POST" });
      setNotice(label);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Aksi pengguna gagal.");
    }
  }

  async function importCsv() {
    if (!file) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const csv = await file.text();
      const result = await apiFetch<{ data: { imported: number } }>("/api/admin/users/import", {
        method: "POST",
        body: JSON.stringify({ csv }),
      });
      setFile(null);
      setNotice(`${result.data.imported} pengguna berhasil diimpor dari file CSV.`);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Impor pengguna gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Frame
      title="Manajemen Pengguna"
      description="Kelola akun karyawan, peran akses, status aktif, dan pemulihan password."
      action={
        <Button
          onClick={() => {
            setSelected(null);
            reset({
              name: "",
              email: "",
              employeeNumber: "",
              roleCode: "EMPLOYEE",
              departmentId: data?.departments[0]?.id ?? "",
            });
            setModal(true);
          }}
        >
          <Plus size={16} />
          Tambah Pengguna
        </Button>
      }
    >
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <Card>
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} flex-1`}
              placeholder="Cari nama, email, atau nomor karyawan..."
            />
            <label className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              {file ? file.name : "Impor CSV"}
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>
            {file && (
              <Button variant="secondary" loading={busy} onClick={() => void importCsv()}>
                Proses Impor
              </Button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Nama</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Departemen</th>
                  <th className="px-5 py-3.5">Peran</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{user.name}</p>
                      <p className="font-mono text-xs text-slate-400">{user.employeeNumber}</p>
                    </td>
                    <td className="px-5 py-4 text-slate-700">{user.email}</td>
                    <td className="px-5 py-4 text-slate-700">{user.department?.name ?? "-"}</td>
                    <td className="px-5 py-4 font-medium text-slate-800">{user.role.name}</td>
                    <td className="px-5 py-4">
                      <StatusBadge value={user.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-3">
                        <button
                          onClick={() => {
                            const deptId =
                              user.department?.id ??
                              data.departments.find((d) => d.code === user.department?.code)?.id ??
                              data.departments[0]?.id ??
                              "";
                            setSelected(user);
                            reset({
                              name: user.name,
                              email: user.email,
                              employeeNumber: user.employeeNumber,
                              roleCode: user.role.code as UserValues["roleCode"],
                              departmentId: deptId,
                            });
                            setModal(true);
                          }}
                          className="text-xs font-semibold text-[#7A332A] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() =>
                            void action(
                              user.id,
                              user.status === "ACTIVE" ? "deactivate" : "activate",
                              `Status ${user.name} berhasil diubah.`,
                            )
                          }
                          className="text-xs font-semibold text-amber-700 hover:underline"
                        >
                          {user.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          onClick={() =>
                            void action(
                              user.id,
                              "reset-password",
                              `Password ${user.name} direset ke password standar sistem.`,
                            )
                          }
                          className="text-xs font-semibold text-slate-700 hover:underline"
                        >
                          Reset Password
                        </button>
                        <button
                          onClick={() => setConfirmDelete(user)}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {modal && data && (
        <Modal title={selected ? "Edit Pengguna" : "Tambah Pengguna"} onClose={() => setModal(false)}>
          <form onSubmit={handleSubmit(save)} className="space-y-4">
            <Field label="Nama Lengkap" error={errors.name?.message}>
              <input {...register("name")} className={inputClass} />
            </Field>
            <Field label="Email Perusahaan" error={errors.email?.message}>
              <input {...register("email")} className={inputClass} />
            </Field>
            <Field label="Nomor Karyawan" error={errors.employeeNumber?.message}>
              <input {...register("employeeNumber")} className={inputClass} placeholder="JSN-EMP-..." />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Peran" error={errors.roleCode?.message}>
                <select {...register("roleCode")} className={inputClass}>
                  {data.roles.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Departemen / Unit" error={errors.departmentId?.message}>
                <select {...register("departmentId")} className={inputClass}>
                  <option value="">Pilih departemen</option>
                  {data.departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setModal(false)}>
                Batal
              </Button>
              <Button type="submit" loading={busy}>
                Simpan Pengguna
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Hapus Pengguna"
        description={`Hapus akun ${confirmDelete?.name ?? ""}? Log audit historis tetap dipertahankan.`}
        confirmLabel="Hapus Pengguna"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          await action(confirmDelete.id, "delete", `Pengguna ${confirmDelete.name} dihapus.`);
          setConfirmDelete(null);
        }}
      />
    </Frame>
  );
}

function Permissions() {
  type MatrixRow = { feature: string; EMPLOYEE: boolean; IT_SUPPORT: boolean; HEAD_IT: boolean; SUPERADMIN: boolean };
  const { data, loading, error, load, setError } = useAdminData<{ matrix: MatrixRow[] }>("/api/admin/permissions");
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (data) setMatrix(data.matrix);
  }, [data]);

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/admin/permissions", {
        method: "PUT",
        body: JSON.stringify({ matrix }),
      });
      setNotice("Matrix hak akses berhasil disimpan.");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menyimpan hak akses.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Frame
      title="Peran dan Hak Akses"
      description="Perubahan matrix diterapkan oleh backend untuk mengontrol hak akses fitur setiap peran."
    >
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Fitur</th>
                  {["EMPLOYEE", "IT_SUPPORT", "HEAD_IT", "SUPERADMIN"].map((role) => (
                    <th key={role} className="px-5 py-3.5 text-center">
                      {role}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matrix.map((row, index) => (
                  <tr key={row.feature} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-semibold text-slate-900">{row.feature}</td>
                    {(["EMPLOYEE", "IT_SUPPORT", "HEAD_IT", "SUPERADMIN"] as const).map((role) => (
                      <td className="px-5 py-4 text-center" key={role}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-stone-300 accent-[#6B2D26] text-[#6B2D26] focus:ring-[#6B2D26]"
                          checked={row[role]}
                          onChange={() =>
                            setMatrix((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, [role]: !item[role] } : item,
                              ),
                            )
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 p-5">
            <Button loading={saving} onClick={() => void save()}>
              Simpan Perubahan
            </Button>
          </div>
        </Card>
      )}
    </Frame>
  );
}

function Tickets() {
  type AdminTicket = { id: string; ticketNumber: string; title: string; status: string; priority: string; createdAt: string };
  const { data, loading, error, load, setError } = useAdminData<{ tickets: AdminTicket[] }>("/api/admin/tickets");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmTicket, setConfirmTicket] = useState<AdminTicket | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [primaryId, setPrimaryId] = useState("");
  const [duplicateId, setDuplicateId] = useState("");
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
  }, []);

  const rows =
    data?.tickets.filter((ticket) =>
      `${ticket.ticketNumber} ${ticket.title}`.toLowerCase().includes(query.toLowerCase()),
    ) ?? [];

  async function remove(ticket: AdminTicket) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/admin/tickets/${ticket.id}`, { method: "DELETE" });
      setNotice(`Tiket ${ticket.ticketNumber} telah dihapus dan dicatat di log audit.`);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menghapus tiket.");
    }
  }

  async function submitMerge(event: React.FormEvent) {
    event.preventDefault();
    if (!primaryId || !duplicateId || primaryId === duplicateId) {
      setError("Pilih dua tiket yang berbeda untuk digabungkan.");
      return;
    }
    setMerging(true);
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/admin/tickets/merge", {
        method: "POST",
        body: JSON.stringify({ primaryId, duplicateId }),
      });
      setMergeOpen(false);
      setPrimaryId("");
      setDuplicateId("");
      setNotice("Tiket duplikat berhasil digabungkan ke tiket utama.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menggabungkan tiket.");
    } finally {
      setMerging(false);
    }
  }

  return (
    <Frame
      title="Semua Tiket Global"
      description="Administrasi tiket lintas departemen, penghapusan, dan penggabungan tiket duplikat."
      action={
        <Button variant="secondary" onClick={() => setMergeOpen(true)} disabled={!data || data.tickets.length < 2}>
          <GitMerge size={16} />
          Gabungkan Duplikat
        </Button>
      }
    >
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <Card>
        <div className="border-b border-slate-100 p-4">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={inputClass}
            placeholder="Cari nomor atau judul tiket..."
          />
        </div>
        {loading ? (
          <LoadingState rows={4} />
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} retry={() => void load()} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="Tidak ada tiket" description="Data tiket global akan muncul di sini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Nomor</th>
                  <th className="px-5 py-3.5">Judul</th>
                  <th className="px-5 py-3.5">Prioritas</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Tanggal</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-[#7A332A]">{ticket.ticketNumber}</td>
                    <td className="px-5 py-4 font-semibold text-slate-900">{ticket.title}</td>
                    <td className="px-5 py-4">
                      <StatusBadge value={ticket.priority} />
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge value={ticket.status} />
                    </td>
                    <td className="px-5 py-4 text-slate-500 tabular-nums">
                      {new Date(ticket.createdAt).toLocaleDateString("id-ID")}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => setConfirmTicket(ticket)}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {mergeOpen && data && (
        <Modal title="Gabungkan Tiket Duplikat" onClose={() => setMergeOpen(false)}>
          <form onSubmit={submitMerge} className="space-y-4">
            <Field label="Tiket Utama (dipertahankan)">
              <select value={primaryId} onChange={(e) => setPrimaryId(e.target.value)} className={inputClass}>
                <option value="">Pilih tiket utama</option>
                {data.tickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ticketNumber} · {t.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tiket Duplikat (akan digabung & dihapus)">
              <select value={duplicateId} onChange={(e) => setDuplicateId(e.target.value)} className={inputClass}>
                <option value="">Pilih tiket duplikat</option>
                {data.tickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ticketNumber} · {t.title}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setMergeOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={merging}>
                Gabungkan Tiket
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(confirmTicket)}
        title="Hapus Tiket"
        description={`Hapus tiket ${confirmTicket?.ticketNumber ?? ""}? Tindakan ini permanen dan dicatat di log audit.`}
        confirmLabel="Hapus Tiket"
        danger
        onCancel={() => setConfirmTicket(null)}
        onConfirm={async () => {
          if (!confirmTicket) return;
          await remove(confirmTicket);
          setConfirmTicket(null);
        }}
      />
    </Frame>
  );
}

function Sla() {
  type SlaConfig = { id: string; name: string; priority: string; responseMinutes: number; resolutionMinutes: number };
  const { data, loading, error, load, setError } = useAdminData<{ configs: SlaConfig[] }>("/api/admin/sla");
  const [editing, setEditing] = useState<SlaConfig | null>(null);
  const [responseMinutes, setResponseMinutes] = useState(30);
  const [resolutionMinutes, setResolutionMinutes] = useState(240);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/admin/sla/${editing.id}`, {
        method: "PUT",
        body: JSON.stringify({ responseMinutes, resolutionMinutes }),
      });
      setNotice(`Target SLA prioritas ${editing.priority} berhasil diperbarui.`);
      setEditing(null);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal memperbarui SLA.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Frame title="Pengaturan SLA" description="Kelola target waktu respons pertama dan batas penyelesaian untuk setiap tingkat prioritas.">
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Nama Kebijakan</th>
                <th className="px-5 py-3.5">Prioritas</th>
                <th className="px-5 py-3.5">Target Respons</th>
                <th className="px-5 py-3.5">Target Penyelesaian</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.configs.map((config) => (
                <tr key={config.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4 font-semibold text-slate-900">{config.name}</td>
                  <td className="px-5 py-4">
                    <StatusBadge value={config.priority} />
                  </td>
                  <td className="px-5 py-4 text-slate-700 tabular-nums">{config.responseMinutes} menit</td>
                  <td className="px-5 py-4 text-slate-700 tabular-nums">
                    {config.resolutionMinutes} menit ({Math.round(config.resolutionMinutes / 60)} jam)
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      onClick={() => {
                        setEditing(config);
                        setResponseMinutes(config.responseMinutes);
                        setResolutionMinutes(config.resolutionMinutes);
                      }}
                      className="text-xs font-semibold text-[#7A332A] hover:underline"
                    >
                      Ubah Target
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {editing && (
        <Modal title={`Edit Target SLA · ${editing.priority}`} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="Target Respons Pertama (menit)">
              <input
                type="number"
                min={5}
                value={responseMinutes}
                onChange={(e) => setResponseMinutes(Number(e.target.value))}
                className={inputClass}
              />
            </Field>
            <Field label="Target Penyelesaian (menit)">
              <input
                type="number"
                min={15}
                value={resolutionMinutes}
                onChange={(e) => setResolutionMinutes(Number(e.target.value))}
                className={inputClass}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Batal
              </Button>
              <Button type="submit" loading={saving}>
                Simpan SLA
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </Frame>
  );
}

function Workflows() {
  type Rule = { id: string; name: string; trigger: string; action: string; priority?: string; isActive: boolean };
  const { data, loading, error, load, setError } = useAdminData<{ rules: Rule[] }>("/api/admin/workflows");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmRule, setConfirmRule] = useState<Rule | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WorkflowValues>({
    resolver: zodResolver(workflowSchema),
    defaultValues: { trigger: "TICKET_CREATED", action: "NOTIFY", priority: "" },
  });

  async function toggle(id: string, isActive: boolean) {
    setError("");
    try {
      await apiFetch(`/api/admin/workflows/${id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !isActive }),
      });
      setNotice(`Aturan workflow berhasil ${!isActive ? "diaktifkan" : "dinonaktifkan"}.`);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal memperbarui aturan.");
    }
  }

  async function createRule(values: WorkflowValues) {
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/admin/workflows", {
        method: "POST",
        body: JSON.stringify({
          name: values.name,
          trigger: values.trigger,
          action: values.action,
          ...(values.priority ? { priority: values.priority } : {}),
        }),
      });
      setModalOpen(false);
      reset();
      setNotice("Aturan workflow baru berhasil ditambahkan.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menambah aturan.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await apiFetch(`/api/admin/workflows/${id}`, { method: "DELETE" });
      setNotice("Aturan workflow dihapus.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menghapus aturan.");
    }
  }

  return (
    <Frame
      title="Workflow dan Otomasi"
      description="Konfigurasikan aturan otomatisasi tiket yang dievaluasi oleh backend."
      action={
        <Button onClick={() => setModalOpen(true)}>
          <Plus size={16} />
          Tambah Aturan
        </Button>
      }
    >
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <div className="space-y-3">
          {data.rules.map((rule) => (
            <Card key={rule.id} className="flex items-center justify-between gap-4 p-5">
              <div>
                <h2 className="font-bold text-slate-900">{rule.name}</h2>
                <p className="mt-1 font-mono text-xs text-slate-500">
                  {rule.trigger} → {rule.action}
                  {rule.priority ? ` (${rule.priority})` : ""}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => void toggle(rule.id, rule.isActive)}
                  className={`h-6 w-11 rounded-full p-1 transition-colors ${rule.isActive ? "bg-[#6B2D26]" : "bg-stone-300"}`}
                  aria-label="Aktifkan atau nonaktifkan aturan"
                >
                  <span
                    className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                      rule.isActive ? "translate-x-5" : ""
                    }`}
                  />
                </button>
                <button
                  onClick={() => setConfirmRule(rule)}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </div>
            </Card>
          ))}
          {data.rules.length === 0 && (
            <Card>
              <EmptyState title="Belum ada workflow" description="Tambahkan aturan otomasi baru untuk mempercepat respon tiket." />
            </Card>
          )}
        </div>
      )}

      {modalOpen && (
        <Modal title="Tambah Aturan Workflow" onClose={() => setModalOpen(false)}>
          <form onSubmit={handleSubmit(createRule)} className="space-y-4">
            <Field label="Nama Aturan" error={errors.name?.message}>
              <input {...register("name")} className={inputClass} placeholder="Contoh: Eskalasi Otomatis Tiket Kritis" />
            </Field>
            <Field label="Pemicu (Trigger)">
              <select {...register("trigger")} className={inputClass}>
                <option value="TICKET_CREATED">TICKET_CREATED (Saat tiket dibuat)</option>
                <option value="STATUS_CHANGED">STATUS_CHANGED (Saat status berubah)</option>
                <option value="PRIORITY_CHANGED">PRIORITY_CHANGED (Saat prioritas berubah)</option>
                <option value="SLA_BREACHED">SLA_BREACHED (Saat SLA terlewati)</option>
              </select>
            </Field>
            <Field label="Tindakan (Action)">
              <select {...register("action")} className={inputClass}>
                <option value="NOTIFY">NOTIFY (Kirim notifikasi)</option>
                <option value="ESCALATE">ESCALATE (Eskalasi ke Head IT)</option>
                <option value="ASSIGN_CATEGORY">ASSIGN_CATEGORY (Arahkan kategori)</option>
                <option value="SET_PRIORITY">SET_PRIORITY (Atur prioritas)</option>
              </select>
            </Field>
            <Field label="Filter Prioritas (opsional)">
              <select {...register("priority")} className={inputClass}>
                <option value="">Semua prioritas</option>
                <option value="LOW">Rendah</option>
                <option value="MEDIUM">Sedang</option>
                <option value="HIGH">Tinggi</option>
                <option value="CRITICAL">Kritis</option>
              </select>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={saving}>
                Simpan Aturan
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(confirmRule)}
        title="Hapus Aturan Workflow"
        description={`Hapus aturan "${confirmRule?.name ?? ""}"?`}
        confirmLabel="Hapus Aturan"
        danger
        onCancel={() => setConfirmRule(null)}
        onConfirm={async () => {
          if (!confirmRule) return;
          await remove(confirmRule.id);
          setConfirmRule(null);
        }}
      />
    </Frame>
  );
}

function Templates() {
  type Tpl = { id: string; code: string; name: string; subject: string; body: string; isActive: boolean };
  const { data, loading, error, load, setError } = useAdminData<{ templates: Tpl[] }>("/api/admin/notification-templates");
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (data?.templates.length && !selected) {
      setSelected(data.templates[0].id);
    }
  }, [data, selected]);

  const item = data?.templates.find((template) => template.id === selected);

  return (
    <Frame title="Template Notifikasi dan Email" description="Gunakan variabel {nama} dan {id_tiket}; pratinjau hasil sebelum menyimpan.">
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
          <Card className="h-fit p-3">
            {data.templates.map((template) => (
              <button
                key={template.id}
                onClick={() => setSelected(template.id)}
                className={`block w-full rounded-lg p-3 text-left text-sm font-medium transition-colors ${
                  selected === template.id ? "bg-[#FBF4F2] font-semibold text-[#6B2D26]" : "text-stone-700 hover:bg-stone-50"
                }`}
              >
                {template.name}
              </button>
            ))}
          </Card>
          <Card className="p-6">
            {item ? (
              <TemplateEditor
                item={item}
                onSaved={() => {
                  setNotice(`Template "${item.name}" berhasil disimpan.`);
                  void load();
                }}
                onError={(msg) => setError(msg)}
              />
            ) : (
              <EmptyState title="Pilih template" description="Pilih salah satu template di sebelah kiri untuk mengedit." />
            )}
          </Card>
        </div>
      )}
    </Frame>
  );
}

function TemplateEditor({
  item,
  onSaved,
  onError,
}: {
  item: { id: string; subject: string; body: string };
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [subject, setSubject] = useState(item.subject);
  const [body, setBody] = useState(item.body);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSubject(item.subject);
    setBody(item.body);
  }, [item]);

  async function save() {
    setSaving(true);
    try {
      await apiFetch(`/api/admin/notification-templates/${item.id}`, {
        method: "PUT",
        body: JSON.stringify({ subject, body }),
      });
      onSaved();
    } catch (reason) {
      onError(reason instanceof ApiError ? reason.message : "Template belum dapat disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Field label="Subjek Email / Notifikasi">
        <input value={subject} onChange={(event) => setSubject(event.target.value)} className={inputClass} />
      </Field>
      <Field label="Isi Template">
        <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={8} className={inputClass} />
      </Field>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Pratinjau Pesan</p>
        <p className="font-semibold text-slate-900">
          {subject.replaceAll("{nama}", "Budi Santoso").replaceAll("{id_tiket}", "JSN-2026-000001")}
        </p>
        <p className="mt-2 whitespace-pre-wrap text-slate-700">
          {body.replaceAll("{nama}", "Budi Santoso").replaceAll("{id_tiket}", "JSN-2026-000001")}
        </p>
      </div>
      <Button loading={saving} onClick={() => void save()}>
        Simpan Template
      </Button>
    </div>
  );
}

function Integrations() {
  type IntItem = { code: string; name: string; configured: boolean; connected: boolean; endpoint?: string };
  const { data, loading, error, load, setError } = useAdminData<{ integrations: IntItem[] }>("/api/admin/integrations");
  const [notice, setNotice] = useState("");
  const [testing, setTesting] = useState("");
  const [editing, setEditing] = useState<IntItem | null>(null);
  const [endpoint, setEndpoint] = useState("");
  const [configured, setConfigured] = useState(false);
  const [saving, setSaving] = useState(false);

  async function testConnection(code: string) {
    setTesting(code);
    setError("");
    setNotice("");
    try {
      const result = await apiFetch<{ data: { message: string } }>(`/api/admin/integrations/${code}/test`, {
        method: "POST",
      });
      setNotice(result.data.message);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Pengujian koneksi gagal.");
    } finally {
      setTesting("");
    }
  }

  async function saveConfig(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/admin/integrations/${editing.code}`, {
        method: "PUT",
        body: JSON.stringify({ endpoint, configured }),
      });
      setNotice(`Konfigurasi ${editing.name} diperbarui.`);
      setEditing(null);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal memperbarui integrasi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Frame title="Integrasi Layanan" description="Uji koneksi layanan eksternal dan perbarui endpoint integrasi.">
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data.integrations.map((integration) => (
            <Card key={integration.code} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">{integration.name}</h2>
                  <StatusBadge value={integration.connected ? "ACTIVE" : "INACTIVE"} />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Status konfigurasi:{" "}
                  <strong className="text-slate-700">
                    {integration.configured ? "Tersedia" : "Belum dikonfigurasi"}
                  </strong>
                </p>
                {integration.endpoint && (
                  <p className="mt-1 truncate font-mono text-xs text-slate-400">{integration.endpoint}</p>
                )}
              </div>
              <div className="mt-5 flex gap-2 border-t border-slate-100 pt-4">
                <Button
                  variant="secondary"
                  loading={testing === integration.code}
                  onClick={() => void testConnection(integration.code)}
                >
                  Uji Koneksi
                </Button>
                <Button
                  onClick={() => {
                    setEditing(integration);
                    setEndpoint(integration.endpoint ?? "");
                    setConfigured(integration.configured);
                  }}
                >
                  Konfigurasi
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={`Konfigurasi · ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={saveConfig} className="space-y-4">
            <Field label="Endpoint / Host">
              <input value={endpoint} onChange={(e) => setEndpoint(e.target.value)} className={inputClass} />
            </Field>
            <label className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={configured}
                onChange={(e) => setConfigured(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Tandai kredensial integrasi sudah tersedia
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Batal
              </Button>
              <Button type="submit" loading={saving}>
                Simpan Konfigurasi
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </Frame>
  );
}

function Assets() {
  const { data, loading, error, load, setError } = useAdminData<{ assets: Asset[] }>("/api/admin/assets");
  const { data: usersData } = useAdminData<{ users: User[] }>("/api/admin/users");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmAsset, setConfirmAsset] = useState<Asset | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AssetValues>({
    resolver: zodResolver(assetSchema),
    defaultValues: { status: "AVAILABLE" },
  });

  async function createAsset(values: AssetValues) {
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/admin/assets", {
        method: "POST",
        body: JSON.stringify({
          assetTag: values.assetTag,
          name: values.name,
          type: values.type,
          serialNumber: values.serialNumber || null,
          warrantyUntil: values.warrantyUntil || null,
          custodianId: values.custodianId || null,
          status: values.status,
        }),
      });
      setModalOpen(false);
      reset();
      setNotice(`Aset ${values.assetTag} berhasil ditambahkan.`);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menambah aset.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await apiFetch(`/api/admin/assets/${id}`, { method: "DELETE" });
      setNotice("Aset dihapus dari inventaris.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menghapus aset.");
    }
  }

  return (
    <Frame
      title="Manajemen Aset"
      description="Kelola perangkat keras, tag aset, kepemilikan karyawan, dan masa garansi."
      action={
        <Button onClick={() => setModalOpen(true)}>
          <Plus size={16} />
          Tambah Aset
        </Button>
      }
    >
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Tag Aset</th>
                <th className="px-5 py-3.5">Perangkat</th>
                <th className="px-5 py-3.5">Jenis</th>
                <th className="px-5 py-3.5">Pemilik</th>
                <th className="px-5 py-3.5">Nomor Seri</th>
                <th className="px-5 py-3.5">Garansi</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.assets.map((asset) => (
                <tr key={asset.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4 font-mono text-xs font-semibold text-[#7A332A]">{asset.assetTag}</td>
                  <td className="px-5 py-4 font-semibold text-slate-900">{asset.name}</td>
                  <td className="px-5 py-4 text-slate-600">{asset.type}</td>
                  <td className="px-5 py-4 text-slate-700">{asset.custodian?.name ?? "-"}</td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-600">{asset.serialNumber ?? "-"}</td>
                  <td className="px-5 py-4 text-slate-600 tabular-nums">{asset.warrantyUntil ?? "-"}</td>
                  <td className="px-5 py-4">
                    <StatusBadge value={asset.status} />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      onClick={() => setConfirmAsset(asset)}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {modalOpen && (
        <Modal title="Tambah Aset Baru" onClose={() => setModalOpen(false)}>
          <form onSubmit={handleSubmit(createAsset)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tag Aset" error={errors.assetTag?.message}>
                <input {...register("assetTag")} className={inputClass} placeholder="AST-LAP-0005" />
              </Field>
              <Field label="Jenis Perangkat" error={errors.type?.message}>
                <input {...register("type")} className={inputClass} placeholder="Laptop / Printer / Router" />
              </Field>
            </div>
            <Field label="Nama Perangkat" error={errors.name?.message}>
              <input {...register("name")} className={inputClass} placeholder="Laptop Lenovo ThinkPad L14" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nomor Seri">
                <input {...register("serialNumber")} className={inputClass} />
              </Field>
              <Field label="Garansi Hingga">
                <input {...register("warrantyUntil")} type="date" className={inputClass} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Pemilik / Penanggung Jawab">
                <select {...register("custodianId")} className={inputClass}>
                  <option value="">Gudang IT (Belum ditugaskan)</option>
                  {usersData?.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select {...register("status")} className={inputClass}>
                  <option value="AVAILABLE">Tersedia</option>
                  <option value="ASSIGNED">Digunakan</option>
                  <option value="MAINTENANCE">Perawatan</option>
                  <option value="RETIRED">Pensiun</option>
                </select>
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={saving}>
                Simpan Aset
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(confirmAsset)}
        title="Hapus Aset"
        description={`Hapus aset ${confirmAsset?.assetTag ?? ""} (${confirmAsset?.name ?? ""}) dari daftar?`}
        confirmLabel="Hapus Aset"
        danger
        onCancel={() => setConfirmAsset(null)}
        onConfirm={async () => {
          if (!confirmAsset) return;
          await remove(confirmAsset.id);
          setConfirmAsset(null);
        }}
      />
    </Frame>
  );
}

function Audit() {
  const { data, loading, error, load } = useAdminData<{
    logs: { id: string; createdAt: string; actor?: { name: string }; action: string; entity: string; ipAddress?: string }[];
  }>("/api/admin/audit-logs");

  return (
    <Frame title="Log Audit" description="Seluruh perubahan administrasi dan keamanan tercatat secara kronologis.">
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Waktu</th>
                <th className="px-5 py-3.5">Pengguna</th>
                <th className="px-5 py-3.5">Aksi</th>
                <th className="px-5 py-3.5">Objek</th>
                <th className="px-5 py-3.5">Alamat IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4 text-slate-500 tabular-nums">
                    {new Date(log.createdAt).toLocaleString("id-ID")}
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-800">{log.actor?.name ?? "Sistem"}</td>
                  <td className="px-5 py-4 font-mono text-xs font-semibold text-[#7A332A]">{log.action}</td>
                  <td className="px-5 py-4 text-slate-700">{log.entity}</td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-500">{log.ipAddress ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </Frame>
  );
}

function Backup() {
  type BackupItem = { id: string; fileName: string; status: string; sizeBytes?: number; createdAt: string };
  const { data, loading, error, load, setError } = useAdminData<{ backups: BackupItem[]; maintenance: boolean }>("/api/admin/backup");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmRestore, setConfirmRestore] = useState<BackupItem | null>(null);

  async function backup() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/admin/backup", { method: "POST" });
      setNotice("Backup database selesai dibuat.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal membuat backup.");
    } finally {
      setBusy(false);
    }
  }

  async function maintenance(value: boolean) {
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/admin/maintenance", {
        method: "PUT",
        body: JSON.stringify({ enabled: value }),
      });
      setNotice(`Mode pemeliharaan ${value ? "diaktifkan" : "dinonaktifkan"}.`);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal mengubah mode pemeliharaan.");
    }
  }

  async function restore(item: BackupItem) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/admin/backup/${item.id}/restore`, { method: "POST" });
      setNotice(`Pemulihan snapshot ${item.fileName} berhasil diproses.`);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal memulihkan backup.");
    }
  }

  return (
    <Frame title="Backup dan Pemeliharaan" description="Jalankan snapshot database dan atur mode pemeliharaan sistem.">
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <>
          <Card className="mb-5 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-bold text-slate-900">Backup Database</h2>
              <p className="mt-1 text-sm text-slate-500">Buat cadangan snapshot terbaru secara manual.</p>
            </div>
            <Button loading={busy} onClick={() => void backup()}>
              Backup Sekarang
            </Button>
          </Card>

          <Card className="mb-6 flex items-center justify-between gap-4 p-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">Mode Pemeliharaan</h2>
              <p className="mt-1 text-sm text-slate-500">
                Saat aktif, login pengguna non-Superadmin akan dibatasi sementara.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void maintenance(!data.maintenance)}
              className={`h-6 w-11 shrink-0 rounded-full p-1 transition-colors ${
                data.maintenance ? "bg-amber-500" : "bg-slate-300"
              }`}
              aria-label="Toggle mode pemeliharaan"
            >
              <span
                className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                  data.maintenance ? "translate-x-5" : ""
                }`}
              />
            </button>
          </Card>

          <Card className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Nama File</th>
                  <th className="px-5 py-3.5">Ukuran</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Waktu</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.backups.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-800">{item.fileName}</td>
                    <td className="px-5 py-4 text-slate-600 tabular-nums">
                      {item.sizeBytes ? `${(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB` : "-"}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge value={item.status} />
                    </td>
                    <td className="px-5 py-4 text-slate-500 tabular-nums">
                      {new Date(item.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => setConfirmRestore(item)}
                        className="text-xs font-semibold text-[#7A332A] hover:underline"
                      >
                        Pulihkan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmRestore)}
        title="Pulihkan Snapshot Database"
        description={`Pulihkan data dari ${confirmRestore?.fileName ?? ""}?`}
        confirmLabel="Pulihkan Sekarang"
        onCancel={() => setConfirmRestore(null)}
        onConfirm={async () => {
          if (!confirmRestore) return;
          await restore(confirmRestore);
          setConfirmRestore(null);
        }}
      />
    </Frame>
  );
}

const SETTING_LABELS: Record<string, string> = {
  company_name: "Nama Perusahaan",
  timezone: "Zona Waktu",
  default_language: "Bahasa Default",
  session_timeout_minutes: "Batas Waktu Sesi (menit)",
  min_password_length: "Panjang Minimum Password",
};

function SettingsPage() {
  const { data, loading, error, load, setError } = useAdminData<{ settings: { key: string; value: string }[] }>("/api/admin/settings");
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (data) setValues(Object.fromEntries(data.settings.map((item) => [item.key, item.value])));
  }, [data]);

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ settings: values }),
      });
      setNotice("Pengaturan sistem berhasil disimpan.");
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Frame
      title="Pengaturan Umum"
      description="Konfigurasi identitas perusahaan, zona waktu, kebijakan password, dan sesi login."
      action={
        <Button loading={saving} onClick={() => void save()}>
          Simpan Pengaturan
        </Button>
      }
    >
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <Card className="grid gap-5 p-6 md:grid-cols-2">
          {data.settings.map((item) => (
            <Field label={SETTING_LABELS[item.key] ?? item.key} key={item.key}>
              <input
                value={values[item.key] ?? item.value}
                onChange={(event) =>
                  setValues((current) => ({ ...current, [item.key]: event.target.value }))
                }
                className={inputClass}
              />
            </Field>
          ))}
        </Card>
      )}
    </Frame>
  );
}

const CHART_COLORS = ["#6B2D26", "#C96D27", "#B91C1C", "#8C5230", "#57534E"];

function Reports() {
  const { data, loading, error, load } = useAdminData<{
    volume: { month: string; total: number }[];
    category: { name: string; total: number }[];
  }>("/api/admin/reports");

  return (
    <Frame title="Laporan Global" description="Ringkasan volume tiket bulanan dan distribusi kategori kendala di seluruh unit.">
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-900">Volume Tiket 6 Bulan</h2>
            <div className="mt-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.volume}>
                  <CartesianGrid vertical={false} stroke="#e7e5e4" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Bar dataKey="total" name="Tiket" fill="#6B2D26" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-900">Distribusi Kategori Tiket</h2>
            <div className="mt-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.category}
                    dataKey="total"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={92}
                    paddingAngle={3}
                  >
                    {data.category.map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </Frame>
  );
}

function Notifications() {
  const { data, loading, error, load, setError } = useAdminData<{
    notifications: { id: string; title: string; message: string; createdAt: string; readAt?: string | null }[];
  }>("/api/notifications");

  async function read(id?: string) {
    try {
      await apiFetch(id ? `/api/notifications/${id}/read` : "/api/notifications/read-all", { method: "POST" });
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Gagal menandai notifikasi.");
    }
  }

  return (
    <Frame
      title="Notifikasi Sistem"
      description="Pemberitahuan backup, keamanan akun, dan aktivitas platform."
      action={
        data?.notifications.some((n) => !n.readAt) ? (
          <Button variant="secondary" onClick={() => void read()}>
            <CheckCheck size={16} />
            Tandai semua dibaca
          </Button>
        ) : undefined
      }
    >
      <LoadingOrError loading={loading} error={error} retry={() => void load()} />
      {data &&
        (data.notifications.length === 0 ? (
          <Card>
            <EmptyState title="Tidak ada notifikasi" description="Pembaruan sistem akan tampil di sini." />
          </Card>
        ) : (
          <Card>
            <div className="divide-y divide-slate-100">
              {data.notifications.map((item) => (
                <div key={item.id} className={`flex gap-4 p-5 ${item.readAt ? "" : "bg-[#FBF4F2]/60"}`}>
                  <div
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                      item.readAt
                        ? "border-stone-200 bg-stone-50 text-stone-500"
                        : "border-[#E8CFC9] bg-[#FBF4F2] text-[#7A332A]"
                    }`}
                  >
                    <ShieldAlert size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col justify-between gap-1 sm:flex-row">
                      <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
                      <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                        {new Date(item.createdAt).toLocaleString("id-ID")}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                    {!item.readAt && (
                      <button
                        onClick={() => void read(item.id)}
                        className="mt-2 text-xs font-semibold text-[#7A332A] hover:underline"
                      >
                        Tandai dibaca
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))}
    </Frame>
  );
}

function Profile() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const pwSchema = z
    .object({
      currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
      newPassword: z.string().min(8, "Minimal 8 karakter"),
      confirmPassword: z.string(),
    })
    .refine((value: { newPassword: string; confirmPassword: string }) => value.newPassword === value.confirmPassword, {
      path: ["confirmPassword"],
      message: "Konfirmasi password berbeda",
    });

  const profSchema = z.object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter"),
    phone: z.string().max(30).optional().nullable(),
  });

  const passwordForm = useForm<z.infer<typeof pwSchema>>({ resolver: zodResolver(pwSchema) });
  const profileForm = useForm<z.infer<typeof profSchema>>({ resolver: zodResolver(profSchema) });

  useEffect(() => {
    void apiFetch<{ data: { user: User } }>("/api/auth/me")
      .then((result) => {
        setUser(result.data.user);
        profileForm.reset({ name: result.data.user.name, phone: result.data.user.phone ?? "" });
      })
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Profil belum dapat dimuat."),
      );
  }, [profileForm]);

  async function saveProfile(values: z.infer<typeof profSchema>) {
    setSavingProfile(true);
    setError("");
    setNotice("");
    try {
      const result = await apiFetch<{ data: { user: User } }>("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify(values),
      });
      setUser(result.data.user);
      setNotice("Profil Superadmin diperbarui.");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Profil gagal diperbarui.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(value: { currentPassword: string; newPassword: string }) {
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/auth/change-password", {
        method: "PUT",
        body: JSON.stringify(value),
      });
      passwordForm.reset();
      setNotice("Password berhasil diperbarui.");
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Password gagal diubah.");
    }
  }

  return (
    <Frame title="Profil Superadmin" description="Kelola data profil dan keamanan kata sandi akun.">
      {error && (
        <div className="mb-4">
          <ErrorState message={error} />
        </div>
      )}
      {notice && (
        <div className="mb-4">
          <NoticeBanner message={notice} onClose={() => setNotice("")} />
        </div>
      )}
      {user && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="text-base font-bold text-slate-900">Data Diri</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Info label="Email" value={user.email} />
              <Info label="Departemen" value={user.department?.name ?? "-"} />
            </div>
            <form onSubmit={profileForm.handleSubmit(saveProfile)} className="mt-5 space-y-4 border-t border-slate-100 pt-5">
              <Field label="Nama Lengkap" error={profileForm.formState.errors.name?.message}>
                <input {...profileForm.register("name")} className={inputClass} />
              </Field>
              <Field label="Nomor Telepon" error={profileForm.formState.errors.phone?.message}>
                <input {...profileForm.register("phone")} className={inputClass} placeholder="0812..." />
              </Field>
              <Button type="submit" loading={savingProfile}>
                Simpan Profil
              </Button>
            </form>
          </Card>

          <Card className="h-fit p-6">
            <h2 className="text-base font-bold text-slate-900">Ganti Password</h2>
            <form onSubmit={passwordForm.handleSubmit(savePassword)} className="mt-5 space-y-4">
              <Field label="Password lama" error={passwordForm.formState.errors.currentPassword?.message}>
                <input {...passwordForm.register("currentPassword")} type="password" className={inputClass} />
              </Field>
              <Field label="Password baru" error={passwordForm.formState.errors.newPassword?.message}>
                <input {...passwordForm.register("newPassword")} type="password" className={inputClass} />
              </Field>
              <Field label="Konfirmasi password" error={passwordForm.formState.errors.confirmPassword?.message}>
                <input {...passwordForm.register("confirmPassword")} type="password" className={inputClass} />
              </Field>
              <Button type="submit" loading={passwordForm.formState.isSubmitting}>
                Simpan Password
              </Button>
            </form>
          </Card>
        </div>
      )}
    </Frame>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-800">{value}</p>
    </div>
  );
}
