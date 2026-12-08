"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, ApiError } from "../../../../lib/api";
import { Button, Card, ErrorState, Field, inputClass, LoadingState, NoticeBanner, PageTitle, StatusBadge } from "../../../../components/ui";

type Policy = {
  id: string;
  name: string;
  priority: string;
  responseMinutes: number;
  resolutionMinutes: number;
  category?: { name: string } | null;
};

const schema = z.object({
  type: z.enum(["SLA", "CATEGORY"]),
  proposal: z.string().trim().min(10, "Usulan minimal 10 karakter"),
});
type Values = z.infer<typeof schema>;

export default function PoliciesPage() {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { type: "SLA" },
  });

  useEffect(() => {
    void apiFetch<{ data: { policies: Policy[] } }>("/api/head/policies")
      .then((result) => setPolicies(result.data.policies))
      .catch((reason) =>
        setError(reason instanceof ApiError ? reason.message : "Kebijakan belum dapat dimuat."),
      )
      .finally(() => setLoading(false));
  }, []);

  async function submit(value: Values) {
    setError("");
    setDone("");
    try {
      await apiFetch("/api/head/policy-proposals", {
        method: "POST",
        body: JSON.stringify(value),
      });
      setDone("Usulan perubahan kebijakan berhasil dikirim kepada Superadmin.");
      reset({ type: "SLA", proposal: "" });
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Usulan belum dapat dikirim.");
    }
  }

  if (loading) return <Card><LoadingState rows={4} /></Card>;

  return (
    <div>
      <PageTitle
        eyebrow="Tata Kelola"
        title="Kebijakan dan SLA"
        description="Lihat aturan target SLA yang berlaku saat ini atau ajukan usulan penyesuaian kepada Superadmin."
      />

      {error && (
        <div className="mb-5">
          <ErrorState message={error} />
        </div>
      )}
      {done && (
        <div className="mb-5">
          <NoticeBanner message={done} onClose={() => setDone("")} />
        </div>
      )}

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3.5">Nama Kebijakan</th>
              <th className="px-5 py-3.5">Prioritas</th>
              <th className="px-5 py-3.5">Target Respons</th>
              <th className="px-5 py-3.5">Target Penyelesaian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {policies.map((policy) => (
              <tr key={policy.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-4 font-semibold text-slate-900">{policy.name}</td>
                <td className="px-5 py-4">
                  <StatusBadge value={policy.priority} />
                </td>
                <td className="px-5 py-4 text-slate-700 tabular-nums">{policy.responseMinutes} menit</td>
                <td className="px-5 py-4 text-slate-700 tabular-nums">
                  {policy.resolutionMinutes} menit ({Math.round(policy.resolutionMinutes / 60)} jam)
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="mt-6 max-w-2xl p-6">
        <h2 className="text-base font-bold text-slate-900">Usulkan Perubahan Kebijakan</h2>
        <form onSubmit={handleSubmit(submit)} className="mt-5 space-y-4">
          <Field label="Jenis usulan">
            <select {...register("type")} className={inputClass}>
              <option value="SLA">Target SLA</option>
              <option value="CATEGORY">Kategori Tiket</option>
            </select>
          </Field>
          <Field label="Detail usulan" error={errors.proposal?.message}>
            <textarea
              {...register("proposal")}
              rows={5}
              className={inputClass}
              placeholder="Jelaskan penyesuaian kebijakan yang diusulkan beserta alasan operasionalnya..."
            />
          </Field>
          <Button type="submit" loading={isSubmitting}>
            Kirim ke Superadmin
          </Button>
        </form>
      </Card>
    </div>
  );
}
