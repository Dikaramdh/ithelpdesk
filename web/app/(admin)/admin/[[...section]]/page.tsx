"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch, apiUpload, ApiError } from "../../../../lib/api";
import type { Asset, User } from "../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, Field, inputClass, LoadingState, PageTitle, StatusBadge } from "../../../../components/ui";

const userSchema = z.object({ name: z.string().min(2), email: z.string().email(), employeeNumber: z.string().min(2), roleCode: z.string().min(1), departmentId: z.string().uuid() });
const noteSchema = z.object({ note: z.string().min(5, "Catatan minimal 5 karakter") });
const settingSchema = z.object({ key: z.string().min(2), value: z.string().min(1) });
type Values = z.infer<typeof userSchema>; type Note = z.infer<typeof noteSchema>; type Setting = z.infer<typeof settingSchema>;

export default function AdminPage() { const params = useParams<{ section?: string[] }>(); const section = params.section?.[0] ?? "dashboard"; const views: Record<string, React.ReactNode> = { dashboard: <Dashboard />, users: <Users />, permissions: <Permissions />, tickets: <Tickets />, sla: <Sla />, workflows: <Workflows />, templates: <Templates />, integrations: <Integrations />, assets: <Assets />, audit: <Audit />, backup: <Backup />, settings: <SettingsPage />, reports: <Reports />, notifications: <Notifications />, profile: <Profile /> }; return views[section] ?? <Dashboard />; }

function useAdminData<T>(path: string) { const [data, setData] = useState<T | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const load = async () => { setLoading(true); try { const result = await apiFetch<{ data: T }>(path); setData(result.data); } catch (reason) { setError(reason instanceof ApiError ? reason.message : "Data belum dapat dimuat."); } finally { setLoading(false); } }; useEffect(() => { void load(); }, [path]); return { data, loading, error, load, setError }; }
function Frame({ title, description, children, action }: { title: string; description?: string; children: React.ReactNode; action?: React.ReactNode }) { return <><PageTitle eyebrow="Superadmin" title={title} description={description} action={action} />{children}</>; }
function LoadingOrError({ loading, error, retry }: { loading: boolean; error: string; retry?: () => void }) { if (loading) return <LoadingState />; return error ? <ErrorState message={error} retry={retry} /> : null; }

function Dashboard() { const { data, loading, error } = useAdminData<{ stats: { totalUsers: number; activeUsers: number; totalTickets: number; systemStatus: string; lastBackup: string | null }; activity: { action: string; actor: string; createdAt: string }[]; trend: { date: string; total: number }[] }>("/api/baru/admin/dashboard"); return <Frame title="Dashboard Sistem" description="Ringkasan kesehatan platform dan aktivitas administrasi terbaru."><LoadingOrError loading={loading} error={error} />{data && <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><Stat label="Total Pengguna" value={data.stats.totalUsers} /><Stat label="Pengguna Aktif" value={data.stats.activeUsers} /><Stat label="Total Tiket" value={data.stats.totalTickets} /><Stat label="Status Sistem" value={data.stats.systemStatus} /><Stat label="Backup Terakhir" value={data.stats.lastBackup ? new Date(data.stats.lastBackup).toLocaleDateString("id-ID") : "Belum ada"} /></div><div className="mt-6 grid gap-6 lg:grid-cols-2"><Card className="p-5"><h2 className="font-bold">Tren Aktivitas Sistem</h2><div className="mt-5 h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={data.trend}><CartesianGrid stroke="#e2e8f0" /><XAxis dataKey="date" /><YAxis allowDecimals={false} /><Tooltip /><Line dataKey="total" stroke="#1E3A8A" strokeWidth={3} /></LineChart></ResponsiveContainer></div></Card><Card><div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold">Aktivitas Terbaru</h2></div>{data.activity.length ? <div className="divide-y divide-slate-100">{data.activity.map((item, index) => <div key={index} className="p-4"><p className="text-sm font-semibold">{item.action}</p><p className="mt-1 text-xs text-slate-500">{item.actor} · {new Date(item.createdAt).toLocaleString("id-ID")}</p></div>)}</div> : <EmptyState title="Belum ada aktivitas" description="Aktivitas audit akan muncul setelah konfigurasi digunakan." />}</Card></div></>}</Frame>; }

function Stat({ label, value }: { label: string; value: string | number }) { return <Card className="p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-[#1E3A8A]">{value}</p></Card>; }

function Users() {
  const { data, loading, error, load, setError } = useAdminData<{
    users: User[];
    roles: { code: string; name: string }[];
    departments: { id: string; name: string }[];
  }>("/api/baru/admin/users");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(false);
  const [selected, setSelected] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(userSchema),
  });
  const rows = useMemo(
    () => data?.users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query.toLowerCase())) ?? [],
    [data, query],
  );

  async function save(value: Values) {
    setBusy(true);
    try {
      await apiFetch(selected ? `/api/baru/admin/users/${selected.id}` : "/api/baru/admin/users", {
        method: selected ? "PUT" : "POST",
        body: JSON.stringify(value),
      });
      setModal(false);
      reset();
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Pengguna belum dapat disimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function action(id: string, actionName: string) {
    if (actionName === "delete" && !window.confirm("Hapus pengguna ini? Data audit tetap dipertahankan.")) return;
    await apiFetch(`/api/baru/admin/users/${id}/${actionName}`, { method: "POST" }).catch((reason) =>
      setError(reason instanceof ApiError ? reason.message : "Aksi pengguna gagal."),
    );
    await load();
  }

  async function importCsv() {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    try {
      await apiUpload<unknown>("/api/baru/admin/users/import", form);
      setFile(null);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Impor pengguna gagal.");
    }
  }

  return (
    <Frame
      title="Manajemen Pengguna"
      description="Kelola pengguna, peran, status akun, dan pemulihan password."
      action={
        <Button onClick={() => { setSelected(null); reset(); setModal(true); }}>
          Tambah Pengguna
        </Button>
      }
    >
      <LoadingOrError loading={loading} error={error} retry={load} />
      {data && (
        <Card>
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} flex-1`}
              placeholder="Cari nama atau email..."
            />
            <label className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
              Impor CSV
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>
            {file && <Button variant="secondary" onClick={importCsv}>Proses Impor</Button>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Nama</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Departemen</th>
                  <th className="px-5 py-3">Peran</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((user) => (
                  <tr key={user.id}>
                    <td className="px-5 py-4 font-semibold">{user.name}</td>
                    <td className="px-5 py-4">{user.email}</td>
                    <td className="px-5 py-4">{user.department?.name ?? "-"}</td>
                    <td className="px-5 py-4">{user.role.name}</td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        {user.status}
                      </span>
                    </td>
                    <td className="flex gap-2 px-5 py-4">
                      <button
                        onClick={() => {
                          setSelected(user);
                          reset({
                            name: user.name,
                            email: user.email,
                            employeeNumber: user.employeeNumber,
                            roleCode: user.role.code,
                            departmentId: user.department?.code ?? "",
                          });
                          setModal(true);
                        }}
                        className="text-xs font-bold text-blue-700"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => action(user.id, user.status === "ACTIVE" ? "deactivate" : "activate")}
                        className="text-xs font-bold text-amber-700"
                      >
                        {user.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                      <button onClick={() => action(user.id, "reset-password")} className="text-xs font-bold text-blue-700">
                        Reset
                      </button>
                      <button onClick={() => action(user.id, "delete")} className="text-xs font-bold text-rose-600">
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {modal && (
        <Modal title={selected ? "Edit Pengguna" : "Tambah Pengguna"} onClose={() => setModal(false)}>
          <form onSubmit={handleSubmit(save)} className="space-y-4">
            <Field label="Nama" error={errors.name?.message}>
              <input {...register("name")} className={inputClass} />
            </Field>
            <Field label="Email" error={errors.email?.message}>
              <input {...register("email")} className={inputClass} />
            </Field>
            <Field label="Nomor karyawan">
              <input {...register("employeeNumber")} className={inputClass} />
            </Field>
            <Field label="Kode peran">
              <input {...register("roleCode")} className={inputClass} placeholder="EMPLOYEE / IT_SUPPORT / HEAD_IT / SUPERADMIN" />
            </Field>
            <Field label="ID departemen">
              <input {...register("departmentId")} className={inputClass} />
            </Field>
            <Button type="submit" loading={busy}>Simpan</Button>
          </form>
        </Modal>
      )}
    </Frame>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button onClick={onClose} className="text-slate-400">×</button></div>{children}</div></div>; }

function Permissions() { const { data, loading, error, load } = useAdminData<{ matrix: { feature: string; EMPLOYEE: boolean; IT_SUPPORT: boolean; HEAD_IT: boolean; SUPERADMIN: boolean }[] }>("/api/baru/admin/permissions"); const [matrix, setMatrix] = useState<typeof data extends { matrix: infer M } | null ? M : never>([] as never); useEffect(() => { if (data) setMatrix(data.matrix as never); }, [data]); async function save() { await apiFetch("/api/baru/admin/permissions", { method: "PUT", body: JSON.stringify({ matrix }) }).then(() => window.alert("Hak akses tersimpan")).catch(() => undefined); } return <Frame title="Peran dan Hak Akses" description="Perubahan matrix diterapkan oleh backend untuk membatasi endpoint, bukan hanya menu frontend."><LoadingOrError loading={loading} error={error} retry={load} />{data && <Card><div className="overflow-x-auto"><table className="w-full min-w-[750px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Fitur</th>{["EMPLOYEE", "IT_SUPPORT", "HEAD_IT", "SUPERADMIN"].map((role) => <th key={role} className="px-5 py-3 text-center">{role}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{(matrix as { feature: string; EMPLOYEE: boolean; IT_SUPPORT: boolean; HEAD_IT: boolean; SUPERADMIN: boolean }[]).map((row, index) => <tr key={row.feature}><td className="px-5 py-4 font-semibold">{row.feature}</td>{["EMPLOYEE", "IT_SUPPORT", "HEAD_IT", "SUPERADMIN"].map((role) => <td className="px-5 py-4 text-center" key={role}><input type="checkbox" checked={row[role as keyof typeof row] as boolean} onChange={() => setMatrix((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [role]: !item[role as keyof typeof item] } : item) as never)} /></td>)}</tr>)}</tbody></table></div><div className="p-5"><Button onClick={save}>Simpan Perubahan</Button></div></Card>}</Frame>; }

function Tickets() { const { data, loading, error, load } = useAdminData<{ tickets: { id: string; ticketNumber: string; title: string; status: string; priority: string; createdAt: string }[] }>("/api/baru/admin/tickets"); const [query, setQuery] = useState(""); const rows = data?.tickets.filter((ticket) => `${ticket.ticketNumber} ${ticket.title}`.toLowerCase().includes(query.toLowerCase())) ?? []; async function remove(id: string) { if (!window.confirm("Hapus tiket ini? Tindakan ini akan dicatat.")) return; await apiFetch(`/api/baru/admin/tickets/${id}`, { method: "DELETE" }).catch(() => undefined); await load(); } return <Frame title="Semua Tiket dan Laporan" description="Administrasi tiket global, penghapusan, dan penggabungan tiket duplikat."><Card><div className="p-4"><input value={query} onChange={(event) => setQuery(event.target.value)} className={inputClass} placeholder="Cari tiket..." /></div>{loading ? <LoadingState /> : error ? <ErrorState message={error} /> : rows.length === 0 ? <EmptyState title="Tidak ada tiket" description="Data tiket global akan muncul dari backend." /> : <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">ID</th><th className="px-5 py-3">Judul</th><th className="px-5 py-3">Prioritas</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Aksi</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map((ticket) => <tr key={ticket.id}><td className="px-5 py-4 font-bold text-blue-700">{ticket.ticketNumber}</td><td className="px-5 py-4 font-semibold">{ticket.title}</td><td className="px-5 py-4"><StatusBadge value={ticket.priority} /></td><td className="px-5 py-4"><StatusBadge value={ticket.status} /></td><td className="px-5 py-4"><button onClick={() => remove(ticket.id)} className="text-xs font-bold text-rose-600">Hapus</button></td></tr>)}</tbody></table></div>}</Card></Frame>; }

function Sla() { const { data, loading, error } = useAdminData<{ configs: { id: string; name: string; priority: string; responseMinutes: number; resolutionMinutes: number }[] }>("/api/baru/admin/sla"); return <Frame title="Pengaturan SLA" description="Kelola target SLA dan usulan jam operasional dari satu tempat."><LoadingOrError loading={loading} error={error} />{data && <Card className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Prioritas</th><th className="px-5 py-3">Respons</th><th className="px-5 py-3">Penyelesaian</th><th className="px-5 py-3">Aksi</th></tr></thead><tbody className="divide-y divide-slate-100">{data.configs.map((config) => <tr key={config.id}><td className="px-5 py-4 font-bold">{config.priority}</td><td className="px-5 py-4">{config.responseMinutes} menit</td><td className="px-5 py-4">{config.resolutionMinutes} menit</td><td className="px-5 py-4"><Link href={`/admin/policies/edit/${config.id}`} className="text-xs font-bold text-blue-700">Edit melalui policy API</Link></td></tr>)}</tbody></table></Card>}</Frame>; }

function Workflows() { const { data, loading, error, load } = useAdminData<{ rules: { id: string; name: string; trigger: string; action: string; isActive: boolean }[] }>("/api/baru/admin/workflows"); async function toggle(id: string, isActive: boolean) { await apiFetch(`/api/baru/admin/workflows/${id}`, { method: "PUT", body: JSON.stringify({ isActive: !isActive }) }).catch(() => undefined); await load(); } async function remove(id: string) { if (!window.confirm("Hapus aturan workflow?")) return; await apiFetch(`/api/baru/admin/workflows/${id}`, { method: "DELETE" }).catch(() => undefined); await load(); } return <Frame title="Workflow dan Otomasi" description="Aturan otomatis harus tersimpan dan dievaluasi oleh backend." action={<Button onClick={() => window.location.assign("/admin/workflows/new")}>Tambah Aturan</Button>}><LoadingOrError loading={loading} error={error} />{data && <div className="space-y-3">{data.rules.map((rule) => <Card key={rule.id} className="flex items-center justify-between gap-4 p-5"><div><h2 className="font-bold">{rule.name}</h2><p className="mt-1 text-sm text-slate-500">{rule.trigger} → {rule.action}</p></div><div className="flex items-center gap-4"><button onClick={() => toggle(rule.id, rule.isActive)} className={`h-6 w-11 rounded-full p-1 ${rule.isActive ? "bg-blue-700" : "bg-slate-300"}`}><span className={`block h-4 w-4 rounded-full bg-white transition ${rule.isActive ? "translate-x-5" : ""}`} /></button><button onClick={() => remove(rule.id)} className="text-xs font-bold text-rose-600">Hapus</button></div></Card>)}{data.rules.length === 0 && <Card><EmptyState title="Belum ada workflow" description="Tambahkan aturan otomasi melalui API administrasi." /></Card>}</div>}</Frame>; }

function Templates() { const { data, loading, error, load } = useAdminData<{ templates: { id: string; code: string; name: string; subject: string; body: string; isActive: boolean }[] }>("/api/baru/admin/notification-templates"); const [selected, setSelected] = useState<string | null>(null); const item = data?.templates.find((template) => template.id === selected); return <Frame title="Template Notifikasi dan Email" description="Gunakan variabel {nama} dan {id_tiket}; pratinjau sebelum menyimpan."><LoadingOrError loading={loading} error={error} />{data && <div className="grid gap-5 lg:grid-cols-[280px_1fr]"> <Card className="p-3">{data.templates.map((template) => <button key={template.id} onClick={() => setSelected(template.id)} className={`block w-full rounded-lg p-3 text-left text-sm ${selected === template.id ? "bg-blue-50 text-blue-800" : "hover:bg-slate-50"}`}>{template.name}</button>)}</Card><Card className="p-6">{item ? <TemplateEditor item={item} onSaved={load} /> : <EmptyState title="Pilih template" description="Pilih template untuk mengedit dan melihat pratinjau." />}</Card></div>}</Frame>; }
function TemplateEditor({ item, onSaved }: { item: { id: string; subject: string; body: string }; onSaved: () => void }) { const [subject, setSubject] = useState(item.subject); const [body, setBody] = useState(item.body); async function save() { await apiFetch(`/api/baru/admin/notification-templates/${item.id}`, { method: "PUT", body: JSON.stringify({ subject, body }) }); onSaved(); } return <div><Field label="Subject"><input value={subject} onChange={(event) => setSubject(event.target.value)} className={inputClass} /></Field><Field label="Isi template"><textarea value={body} onChange={(event) => setBody(event.target.value)} rows={10} className={`${inputClass} mt-3`} /></Field><div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm"><p className="mb-2 font-bold">Pratinjau</p>{body.replaceAll("{nama}", "Nama Pengguna").replaceAll("{id_tiket}", "TKT-0001")}</div><Button className="mt-4" onClick={save}>Simpan Template</Button></div>; }

function Integrations() { const { data, loading, error } = useAdminData<{ integrations: { code: string; name: string; configured: boolean; connected: boolean }[] }>("/api/baru/admin/integrations"); return <Frame title="Integrasi" description="Status terhubung hanya ditampilkan setelah uji koneksi nyata dari backend."><LoadingOrError loading={loading} error={error} />{data && <div className="grid gap-5 md:grid-cols-2">{data.integrations.map((integration) => <Card key={integration.code} className="p-5"><div className="flex justify-between"><h2 className="font-bold">{integration.name}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${integration.connected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{integration.connected ? "Terhubung" : "Belum diuji"}</span></div><p className="mt-3 text-sm text-slate-500">Konfigurasi: {integration.configured ? "Tersedia" : "Belum dikonfigurasi"}</p><div className="mt-5 flex gap-2"><Button variant="secondary" onClick={() => apiFetch(`/api/baru/admin/integrations/${integration.code}/test`, { method: "POST" })}>Uji Koneksi</Button><Button onClick={() => window.location.assign(`/admin/integrations/${integration.code}`)}>Konfigurasi</Button></div></Card>)}</div>}</Frame>; }

function Assets() { const { data, loading, error, load } = useAdminData<{ assets: Asset[] }>("/api/baru/admin/assets"); async function remove(id: string) { if (!window.confirm("Hapus aset ini?")) return; await apiFetch(`/api/baru/admin/assets/${id}`, { method: "DELETE" }).catch(() => undefined); await load(); } return <Frame title="Manajemen Aset" description="Kelola perangkat, kepemilikan, nomor seri, dan status aset." action={<Button onClick={() => window.location.assign("/admin/assets/new")}>Tambah Aset</Button>}><LoadingOrError loading={loading} error={error} />{data && <Card className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Perangkat</th><th className="px-5 py-3">Jenis</th><th className="px-5 py-3">Pemilik</th><th className="px-5 py-3">Nomor Seri</th><th className="px-5 py-3">Garansi</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Aksi</th></tr></thead><tbody className="divide-y divide-slate-100">{data.assets.map((asset) => <tr key={asset.id}><td className="px-5 py-4 font-semibold">{asset.name}</td><td className="px-5 py-4">{asset.type}</td><td className="px-5 py-4">{asset.custodian?.name ?? "-"}</td><td className="px-5 py-4">{asset.serialNumber ?? "-"}</td><td className="px-5 py-4">{asset.warrantyUntil ?? "-"}</td><td className="px-5 py-4"><StatusBadge value={asset.status} /></td><td className="px-5 py-4"><button onClick={() => remove(asset.id)} className="text-xs font-bold text-rose-600">Hapus</button></td></tr>)}</tbody></table></Card>}</Frame>; }

function Audit() { const { data, loading, error } = useAdminData<{ logs: { id: string; createdAt: string; actor?: { name: string }; action: string; entity: string; ipAddress?: string }[] }>("/api/baru/admin/audit-logs"); return <Frame title="Log Audit" description="Seluruh perubahan administrasi dicatat dan dapat ditelusuri."><LoadingOrError loading={loading} error={error} />{data && <Card className="overflow-x-auto"><table className="w-full min-w-[750px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Waktu</th><th className="px-5 py-3">Pengguna</th><th className="px-5 py-3">Aksi</th><th className="px-5 py-3">Objek</th><th className="px-5 py-3">IP</th></tr></thead><tbody className="divide-y divide-slate-100">{data.logs.map((log) => <tr key={log.id}><td className="px-5 py-4">{new Date(log.createdAt).toLocaleString("id-ID")}</td><td className="px-5 py-4">{log.actor?.name ?? "Sistem"}</td><td className="px-5 py-4 font-semibold">{log.action}</td><td className="px-5 py-4">{log.entity}</td><td className="px-5 py-4">{log.ipAddress ?? "-"}</td></tr>)}</tbody></table></Card>}</Frame>; }

function Backup() { const { data, loading, error, load } = useAdminData<{ backups: { id: string; fileName: string; status: string; sizeBytes?: number; createdAt: string }[]; maintenance: boolean }>("/api/baru/admin/backup"); const [busy, setBusy] = useState(false); async function backup() { setBusy(true); try { await apiFetch("/api/baru/admin/backup", { method: "POST" }); await load(); } finally { setBusy(false); } } async function maintenance(value: boolean) { await apiFetch("/api/baru/admin/maintenance", { method: "PUT", body: JSON.stringify({ enabled: value }) }).catch(() => undefined); await load(); } return <Frame title="Backup dan Pemeliharaan" description="Status backup berasal dari hasil proses backend, bukan notifikasi frontend semata."><LoadingOrError loading={loading} error={error} />{data && <><Card className="mb-6 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"><div><h2 className="font-bold">Backup Database</h2><p className="mt-1 text-sm text-slate-500">Jalankan backup dan pantau status aktualnya.</p></div><Button loading={busy} onClick={backup}>Backup Sekarang</Button></Card><Card className="mb-6 flex items-center justify-between p-5"><div><h2 className="font-bold">Mode Pemeliharaan</h2><p className="mt-1 text-sm text-slate-500">Saat aktif, akses pengguna umum dapat dibatasi oleh backend.</p></div><button onClick={() => maintenance(!data.maintenance)} className={`h-6 w-11 rounded-full p-1 ${data.maintenance ? "bg-amber-500" : "bg-slate-300"}`}><span className={`block h-4 w-4 rounded-full bg-white ${data.maintenance ? "translate-x-5" : ""}`} /></button></Card><Card className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">File</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Waktu</th><th className="px-5 py-3">Aksi</th></tr></thead><tbody className="divide-y divide-slate-100">{data.backups.map((item) => <tr key={item.id}><td className="px-5 py-4">{item.fileName}</td><td className="px-5 py-4"><StatusBadge value={item.status} /></td><td className="px-5 py-4">{new Date(item.createdAt).toLocaleString("id-ID")}</td><td className="px-5 py-4"><button onClick={() => apiFetch(`/api/baru/admin/backup/${item.id}/restore`, { method: "POST" })} className="text-xs font-bold text-blue-700">Pulihkan</button></td></tr>)}</tbody></table></Card></>}</Frame>; }

function SettingsPage() { const { data, loading, error, load } = useAdminData<{ settings: { key: string; value: string }[] }>("/api/baru/admin/settings"); const [values, setValues] = useState<Record<string, string>>({}); useEffect(() => { if (data) setValues(Object.fromEntries(data.settings.map((item) => [item.key, item.value]))); }, [data]); async function save() { await apiFetch("/api/baru/admin/settings", { method: "PUT", body: JSON.stringify({ settings: values }) }).then(load).catch(() => undefined); } return <Frame title="Pengaturan Umum" description="Nama perusahaan, zona waktu, bahasa, password policy, dan sesi." action={<Button onClick={save}>Simpan Pengaturan</Button>}><LoadingOrError loading={loading} error={error} />{data && <Card className="grid gap-5 p-6 md:grid-cols-2">{data.settings.map((item) => <Field label={item.key} key={item.key}><input value={values[item.key] ?? item.value} onChange={(event) => setValues((current) => ({ ...current, [item.key]: event.target.value }))} className={inputClass} /></Field>)}</Card>}</Frame>; }

function Reports() { const { data, loading, error } = useAdminData<{ volume: { month: string; total: number }[]; category: { name: string; total: number }[] }>("/api/baru/admin/reports"); return <Frame title="Semua Tiket dan Laporan" description="Laporan global untuk volume dan kategori tiket."><LoadingOrError loading={loading} error={error} />{data && <Card className="p-5"><h2 className="font-bold">Volume Tiket</h2><div className="mt-5 h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.volume}><CartesianGrid vertical={false} stroke="#e2e8f0" /><XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="total" fill="#1E3A8A" /></BarChart></ResponsiveContainer></div></Card>}</Frame>; }

function Notifications() { const { data, loading, error, load } = useAdminData<{ notifications: { id: string; title: string; message: string; createdAt: string; readAt?: string | null }[] }>("/api/baru/notifications"); async function read(id?: string) { await apiFetch(id ? `/api/baru/notifications/${id}/read` : "/api/baru/notifications/read-all", { method: "POST" }).catch(() => undefined); await load(); } return <Frame title="Notifikasi" action={<Button variant="secondary" onClick={() => read()}>Tandai semua dibaca</Button>}><LoadingOrError loading={loading} error={error} />{data && <Card><div className="divide-y divide-slate-100">{data.notifications.map((item) => <div key={item.id} className={`p-5 ${item.readAt ? "" : "bg-blue-50/40"}`}><div className="flex justify-between"><b>{item.title}</b><span className="text-xs text-slate-400">{new Date(item.createdAt).toLocaleString("id-ID")}</span></div><p className="mt-1 text-sm text-slate-600">{item.message}</p>{!item.readAt && <button onClick={() => read(item.id)} className="mt-2 text-xs font-bold text-blue-700">Tandai dibaca</button>}</div>)}</div></Card>}</Frame>; }

function Profile() { const [user, setUser] = useState<User | null>(null); const [error, setError] = useState(""); const schema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8), confirmPassword: z.string() }).refine((value: { currentPassword: string; newPassword: string; confirmPassword: string }) => value.newPassword === value.confirmPassword, { path: ["confirmPassword"], message: "Konfirmasi password berbeda" }); const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<Setting & { currentPassword: string; newPassword: string; confirmPassword: string }>({ resolver: zodResolver(schema) as never }); useEffect(() => { void apiFetch<{ data: { user: User } }>("/api/baru/auth/me").then((result) => setUser(result.data.user)).catch((reason) => setError(reason instanceof ApiError ? reason.message : "Profil belum dapat dimuat.")); }, []); async function save(value: { currentPassword: string; newPassword: string }) { await apiFetch("/api/baru/auth/change-password", { method: "PUT", body: JSON.stringify(value) }).then(() => reset()).catch((reason) => setError(reason instanceof ApiError ? reason.message : "Password gagal diubah.")); } return <Frame title="Profil Superadmin" description="Kelola data profil dan keamanan akun.">{error && <ErrorState message={error} />}{user && <div className="grid gap-6 lg:grid-cols-2"><Card className="p-6"><h2 className="font-bold">Data Diri</h2><div className="mt-5 grid gap-4"><Info label="Nama" value={user.name} /><Info label="Email" value={user.email} /><Info label="Departemen" value={user.department?.name ?? "-"} /></div></Card><Card className="p-6"><h2 className="font-bold">Ganti Password</h2><form onSubmit={handleSubmit((value) => save(value))} className="mt-5 space-y-4"><Field label="Password lama" error={errors.currentPassword?.message}><input {...register("currentPassword")} type="password" className={inputClass} /></Field><Field label="Password baru" error={errors.newPassword?.message}><input {...register("newPassword")} type="password" className={inputClass} /></Field><Field label="Konfirmasi" error={errors.confirmPassword?.message}><input {...register("confirmPassword")} type="password" className={inputClass} /></Field><Button type="submit" loading={isSubmitting}>Simpan Password</Button></form></Card></div>}</Frame>; }
function Info({ label, value }: { label: string; value: string }) { return <div><p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-sm font-semibold">{value}</p></div>; }
