export type ApiErrorShape = { error?: { code?: string; message?: string; details?: unknown } };

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let activeRefreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (!activeRefreshPromise) {
    activeRefreshPromise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        activeRefreshPromise = null;
      });
  }
  return activeRefreshPromise;
}

export async function apiFetch<T>(path: string, init?: RequestInit, retryOn401 = true): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });

  if (
    response.status === 401 &&
    retryOn401 &&
    !path.startsWith("/api/auth/login") &&
    !path.startsWith("/api/auth/refresh") &&
    !path.startsWith("/api/auth/logout")
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiFetch<T>(path, init, false);
    }
  }

  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as (T & ApiErrorShape) | null;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error?.message ?? "Terjadi kesalahan pada server",
      body?.error?.details,
    );
  }
  return body as T;
}

export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  const response = await fetch(path, { method: "POST", body: formData, credentials: "include" });
  const body = (await response.json().catch(() => null)) as (T & ApiErrorShape) | null;
  if (!response.ok) throw new ApiError(response.status, body?.error?.message ?? "Gagal mengunggah lampiran");
  return body as T;
}

type TicketAttachmentUploadSignature = {
  data: {
    mode?: "cloudinary" | "local";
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

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.includes(",") ? result.split(",")[1] : result);
    };
    reader.onerror = () => reject(new Error("Gagal membaca file"));
    reader.readAsDataURL(file);
  });
}

export async function uploadTicketAttachment<T>(path: string, file: File): Promise<T> {
  const signedUpload = await apiFetch<TicketAttachmentUploadSignature>(`${path}/signature`, {
    method: "POST",
    body: JSON.stringify({ fileName: file.name, mimeType: file.type, sizeBytes: file.size }),
  });
  const signature = signedUpload.data;

  if (signature.mode === "local" || !signature.uploadUrl) {
    const inlineContentBase64 = await fileToBase64(file);
    return apiFetch<T>(path, {
      method: "POST",
      body: JSON.stringify({
        publicId: signature.publicId,
        fileName: signature.fileName,
        mimeType: signature.mimeType,
        sizeBytes: file.size,
        inlineContentBase64,
      }),
    });
  }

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
    const message =
      typeof uploadBody?.error?.message === "string"
        ? uploadBody.error.message
        : "Gagal mengunggah file ke Cloudinary";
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
      sizeBytes: file.size,
    }),
  });
}
