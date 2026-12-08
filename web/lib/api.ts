export type ApiErrorShape = { error?: { code?: string; message?: string; details?: unknown } };

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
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
  const response = await fetch(path, { method: "POST", body: formData, credentials: "include" });
  const body = (await response.json().catch(() => null)) as T & ApiErrorShape;
  if (!response.ok) throw new ApiError(response.status, body?.error?.message ?? "Gagal mengunggah lampiran");
  return body as T;
}

type TicketAttachmentUploadSignature = {
  data: {
    uploadUrl: string;
    apiKey: string;
    deliveryType: string;
    timestamp: number;
    publicId: string;
    context: string;
    signature: string;
    fileName: string;
    mimeType: string;
  };
};

export async function uploadTicketAttachment<T>(path: string, file: File): Promise<T> {
  const signedUpload = await apiFetch<TicketAttachmentUploadSignature>(`${path}/signature`, {
    method: "POST",
    body: JSON.stringify({ fileName: file.name, mimeType: file.type, sizeBytes: file.size }),
  });
  const signature = signedUpload.data;
  const formData = new FormData();
  formData.set("file", file);
  formData.set("api_key", signature.apiKey);
  formData.set("timestamp", String(signature.timestamp));
  formData.set("public_id", signature.publicId);
  formData.set("type", signature.deliveryType);
  formData.set("overwrite", "false");
  formData.set("context", signature.context);
  formData.set("signature", signature.signature);

  const uploadResponse = await fetch(signature.uploadUrl, { method: "POST", body: formData });
  const uploadBody = (await uploadResponse.json().catch(() => null)) as {
    public_id?: unknown;
    error?: { message?: unknown };
  } | null;
  if (!uploadResponse.ok) {
    const message = typeof uploadBody?.error?.message === "string" ? uploadBody.error.message : "Gagal mengunggah file ke Cloudinary";
    throw new ApiError(uploadResponse.status, message);
  }
  if (typeof uploadBody?.public_id !== "string" || uploadBody.public_id !== signature.publicId) {
    throw new ApiError(502, "Cloudinary mengembalikan respons upload yang tidak valid");
  }

  return apiFetch<T>(path, {
    method: "POST",
    body: JSON.stringify({
      publicId: uploadBody.public_id,
      fileName: signature.fileName,
      mimeType: signature.mimeType,
    }),
  });
}
