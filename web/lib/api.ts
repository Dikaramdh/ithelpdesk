const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";

export type ApiErrorShape = { error?: { code?: string; message?: string; details?: unknown } };

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as T & ApiErrorShape;
  if (!response.ok) throw new ApiError(response.status, body?.error?.message ?? "Terjadi kesalahan pada server", body?.error?.details);
  return body as T;
}

export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, { method: "POST", body: formData, credentials: "include" });
  const body = (await response.json().catch(() => null)) as T & ApiErrorShape;
  if (!response.ok) throw new ApiError(response.status, body?.error?.message ?? "Gagal mengunggah lampiran");
  return body as T;
}
