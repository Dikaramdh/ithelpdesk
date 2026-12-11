"use client";

import { Laptop, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../../../../lib/api";
import type { Asset } from "../../../../lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageTitle, StatusBadge, inputClass } from "../../../../components/ui";

export default function AssetsPage() {
  const [name, setName] = useState("");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(ownerQuery = "") {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ data: { assets: Asset[] } }>(
        `/api/support/assets?owner=${encodeURIComponent(ownerQuery)}`,
      );
      setAssets(result.data.assets);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Daftar aset belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load("");
  }, []);

  return (
    <div>
      <PageTitle
        eyebrow="Inventaris Perangkat"
        title="Aset Pengguna"
        description="Cari perangkat keras berdasarkan nama pemilik atau pantau status garansi perangkat aktif."
      />

      <Card className="p-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void load(name);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={`${inputClass} pl-10`}
              placeholder="Cari nama karyawan (contoh: Budi Santoso)..."
            />
          </div>
          <Button type="submit" loading={loading}>
            Cari Aset
          </Button>
          {name && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setName("");
                void load("");
              }}
            >
              Reset
            </Button>
          )}
        </form>
      </Card>

      {error && (
        <div className="mt-5">
          <ErrorState message={error} retry={() => void load(name)} />
        </div>
      )}

      {loading ? (
        <Card className="mt-5">
          <LoadingState rows={4} />
        </Card>
      ) : !error && assets.length === 0 ? (
        <Card className="mt-5">
          <EmptyState
            title="Aset tidak ditemukan"
            description="Tidak ada perangkat yang sesuai dengan nama karyawan tersebut."
          />
        </Card>
      ) : (
        <Card className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Tag Aset</th>
                <th className="px-5 py-3.5">Pemilik</th>
                <th className="px-5 py-3.5">Perangkat</th>
                <th className="px-5 py-3.5">Jenis</th>
                <th className="px-5 py-3.5">Nomor Seri</th>
                <th className="px-5 py-3.5">Garansi</th>
                <th className="px-5 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assets.map((asset) => (
                <tr key={asset.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4 font-mono text-xs font-semibold text-[#7A332A]">{asset.assetTag}</td>
                  <td className="px-5 py-4 font-semibold text-slate-900">
                    {asset.custodian?.name ?? "Gudang IT"}
                  </td>
                  <td className="px-5 py-4 text-slate-800">
                    <span className="inline-flex items-center gap-2">
                      <Laptop size={15} className="shrink-0 text-[#7A332A]" />
                      {asset.name}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{asset.type}</td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-600">
                    {asset.serialNumber ?? "-"}
                  </td>
                  <td className="px-5 py-4 text-slate-600 tabular-nums">
                    {asset.warrantyUntil
                      ? new Date(asset.warrantyUntil).toLocaleDateString("id-ID")
                      : "-"}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge value={asset.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
