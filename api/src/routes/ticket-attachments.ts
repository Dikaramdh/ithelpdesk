import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { Router, type Request } from "express";
import { z } from "zod";
import { AuthError } from "../auth/service";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { store, useInMemoryStore } from "../db/store";
import { requireAuth } from "../middleware/auth";
import { requireRoles } from "../middleware/roles";

const maxFileSizeBytes = 10 * 1024 * 1024;
const signedUrlLifetimeSeconds = 5 * 60;
const uploadFolder = "ticket-attachments";
const deliveryType = "authenticated";
const supportedFiles: Record<string, { mimeTypes: string[]; resourceType: "image" | "raw"; formats: string[] }> = {
  ".jpg": { mimeTypes: ["image/jpeg"], resourceType: "image", formats: ["jpg", "jpeg"] },
  ".jpeg": { mimeTypes: ["image/jpeg"], resourceType: "image", formats: ["jpg", "jpeg"] },
  ".png": { mimeTypes: ["image/png"], resourceType: "image", formats: ["png"] },
  ".webp": { mimeTypes: ["image/webp"], resourceType: "image", formats: ["webp"] },
  ".pdf": { mimeTypes: ["application/pdf"], resourceType: "raw", formats: ["pdf"] },
  ".txt": { mimeTypes: ["text/plain"], resourceType: "raw", formats: ["txt"] },
  ".csv": { mimeTypes: ["text/csv", "application/vnd.ms-excel"], resourceType: "raw", formats: ["csv"] },
  ".doc": { mimeTypes: ["application/msword"], resourceType: "raw", formats: ["doc"] },
  ".docx": { mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"], resourceType: "raw", formats: ["docx"] },
  ".xls": { mimeTypes: ["application/vnd.ms-excel"], resourceType: "raw", formats: ["xls"] },
  ".xlsx": { mimeTypes: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"], resourceType: "raw", formats: ["xlsx"] },
};

const ticketIdSchema = z.object({ ticketId: z.string().uuid() });
const signatureRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(100),
  sizeBytes: z.number().int().positive(),
});
const finalizeUploadSchema = z.object({
  publicId: z.string().trim().min(1).max(500),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(100),
  sizeBytes: z.number().int().positive().optional(),
  inlineContentBase64: z.string().optional(),
});

type CloudinaryResource = {
  public_id: string;
  resource_type: string;
  type: string;
  format: string;
  bytes: number;
};

export const ticketAttachmentRouter = createTicketAttachmentRouter(false);
export const supportTicketAttachmentRouter = createTicketAttachmentRouter(true);

function hasCloudinaryConfig() {
  return Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);
}

function createTicketAttachmentRouter(supportOnly: boolean) {
  const router = Router();
  router.use(requireAuth);
  if (supportOnly) router.use(requireRoles("IT_SUPPORT", "HEAD_IT", "SUPERADMIN"));

  router.post("/:ticketId/attachments/signature", async (request, response) => {
    const { ticketId } = ticketIdSchema.parse(request.params);
    await assertTicketAccess(ticketId, request, supportOnly);

    const input = signatureRequestSchema.parse(request.body);
    if (input.sizeBytes > maxFileSizeBytes) {
      throw new AuthError("Ukuran file maksimal 10 MB", 413, "FILE_TOO_LARGE");
    }

    const fileName = sanitizeFileName(input.fileName);
    const fileType = getFileType(fileName, input.mimeType);
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = `${uploadFolder}/${ticketId}/${fileType.resourceType}/${randomUUID()}`;
    const context = `ticketId=${ticketId}|fileName=${fileName}|mimeType=${input.mimeType}`;

    if (!hasCloudinaryConfig()) {
      return response.json({
        data: {
          mode: "local",
          uploadUrl: "",
          apiKey: "",
          resourceType: fileType.resourceType,
          deliveryType: "local",
          timestamp,
          publicId,
          context,
          signature: "local-preview",
          fileName,
          mimeType: input.mimeType,
        },
      });
    }

    const cloud = getCloudinaryClient();
    const signedParams = {
      context,
      overwrite: false,
      public_id: publicId,
      timestamp,
      type: deliveryType,
    };

    response.json({
      data: {
        mode: "cloudinary",
        uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.cloudinary.cloudName!)}/${fileType.resourceType}/upload`,
        apiKey: env.cloudinary.apiKey,
        resourceType: fileType.resourceType,
        deliveryType,
        timestamp,
        publicId,
        context,
        signature: cloud.utils.api_sign_request(signedParams, env.cloudinary.apiSecret!),
        fileName,
        mimeType: input.mimeType,
      },
    });
  });

  router.post("/:ticketId/attachments", async (request, response) => {
    const { ticketId } = ticketIdSchema.parse(request.params);
    await assertTicketAccess(ticketId, request, supportOnly);

    const input = finalizeUploadSchema.parse(request.body);
    const fileName = sanitizeFileName(input.fileName);
    const fileType = getFileType(fileName, input.mimeType);

    // Local preview / in-memory fallback when Cloudinary is not configured
    if (!hasCloudinaryConfig() || useInMemoryStore()) {
      const id = randomUUID();
      const url = `${request.baseUrl}/${ticketId}/attachments/${id}/download`;
      const sizeBytes = input.sizeBytes ?? (input.inlineContentBase64 ? Buffer.byteLength(input.inlineContentBase64, "base64") : 1024);
      if (sizeBytes > maxFileSizeBytes) {
        throw new AuthError("Ukuran file maksimal 10 MB", 413, "FILE_TOO_LARGE");
      }
      const attachment = {
        id,
        ticketId,
        fileName,
        mimeType: input.mimeType,
        sizeBytes,
        url,
        storageKey: input.publicId,
        inlineContentBase64: input.inlineContentBase64,
        createdAt: new Date().toISOString(),
      };
      store.attachments.push(attachment);
      store.histories.unshift({
        id: randomUUID(),
        ticketId,
        actorId: request.auth!.id,
        action: "ATTACHED",
        description: `Lampiran ditambahkan: ${fileName}`,
        createdAt: attachment.createdAt,
      });
      return response.status(201).json({
        data: {
          attachment: {
            id: attachment.id,
            fileName: attachment.fileName,
            mimeType: attachment.mimeType,
            sizeBytes: attachment.sizeBytes,
            url: attachment.url,
            createdAt: attachment.createdAt,
          },
        },
      });
    }

    const publicIdPrefix = `${uploadFolder}/${ticketId}/`;
    if (!input.publicId.startsWith(publicIdPrefix)) {
      throw new AuthError("Lampiran tidak cocok dengan tiket ini", 400, "INVALID_ATTACHMENT");
    }

    const publicIdParts = input.publicId.slice(publicIdPrefix.length).split("/");
    const [resourceType, assetId] = publicIdParts;
    if (
      publicIdParts.length !== 2 ||
      (resourceType !== "image" && resourceType !== "raw") ||
      !assetId ||
      !/^[0-9a-f-]{36}$/i.test(assetId)
    ) {
      throw new AuthError("Data lampiran tidak valid", 400, "INVALID_ATTACHMENT");
    }

    if (fileType.resourceType !== resourceType) {
      throw new AuthError("Jenis file tidak cocok dengan upload", 400, "INVALID_ATTACHMENT");
    }

    const cloud = getCloudinaryClient();
    const asset = await getCloudinaryResource(cloud, input.publicId, resourceType);
    if (
      asset.public_id !== input.publicId ||
      asset.resource_type !== resourceType ||
      asset.type !== deliveryType ||
      !fileType.formats.includes(asset.format.toLowerCase()) ||
      !Number.isSafeInteger(asset.bytes) ||
      asset.bytes <= 0 ||
      asset.bytes > maxFileSizeBytes
    ) {
      await deleteCloudinaryAsset(cloud, input.publicId, resourceType);
      throw new AuthError("File Cloudinary tidak memenuhi kebijakan lampiran", 400, "INVALID_ATTACHMENT");
    }

    let attachment;
    try {
      attachment = await prisma.ticketAttachment.create({
        data: {
          ticketId,
          uploadedById: request.auth!.id,
          fileName,
          storageKey: asset.public_id,
          cloudinaryResourceType: asset.resource_type,
          cloudinaryFormat: asset.format,
          mimeType: input.mimeType,
          sizeBytes: BigInt(asset.bytes),
        },
      });
    } catch (error) {
      await deleteCloudinaryAsset(cloud, input.publicId, resourceType);
      throw error;
    }

    response.status(201).json({
      data: {
        attachment: {
          id: attachment.id,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          sizeBytes: Number(attachment.sizeBytes),
          url: `${request.baseUrl}/${ticketId}/attachments/${attachment.id}/download`,
          createdAt: attachment.createdAt,
        },
      },
    });
  });

  router.get("/:ticketId/attachments/:attachmentId/download", async (request, response) => {
    const { ticketId } = ticketIdSchema.parse(request.params);
    const attachmentId = z.string().uuid().parse(request.params.attachmentId);
    await assertTicketAccess(ticketId, request, supportOnly);

    if (!hasCloudinaryConfig() || useInMemoryStore()) {
      const localAttachment = store.attachments.find((a) => a.id === attachmentId && a.ticketId === ticketId);
      if (!localAttachment) throw new AuthError("Lampiran tidak ditemukan", 404, "ATTACHMENT_NOT_FOUND");
      const safeHeaderFileName = sanitizeFileName(localAttachment.fileName).replace(/["\\;\r\n]/g, "_");
      response.setHeader("Content-Type", localAttachment.mimeType);
      response.setHeader("Content-Disposition", `inline; filename="${safeHeaderFileName}"`);
      if (localAttachment.inlineContentBase64) {
        return response.send(Buffer.from(localAttachment.inlineContentBase64, "base64"));
      }
      return response.send(Buffer.from(`Lampiran ${safeHeaderFileName}`));
    }

    const attachment = await prisma.ticketAttachment.findFirst({
      where: { id: attachmentId, ticketId },
    });
    if (!attachment) throw new AuthError("Lampiran tidak ditemukan", 404, "ATTACHMENT_NOT_FOUND");
    if (!attachment.cloudinaryResourceType || !attachment.cloudinaryFormat) {
      throw new AuthError("Lampiran ini belum tersedia di Cloudinary", 410, "ATTACHMENT_STORAGE_UNAVAILABLE");
    }
    if (attachment.cloudinaryResourceType !== "image" && attachment.cloudinaryResourceType !== "raw") {
      throw new AuthError("Jenis penyimpanan lampiran tidak valid", 410, "ATTACHMENT_STORAGE_UNAVAILABLE");
    }

    const cloud = getCloudinaryClient();
    const downloadUrl = cloud.utils.private_download_url(attachment.storageKey, attachment.cloudinaryFormat, {
      attachment: true,
      expires_at: Math.floor(Date.now() / 1000) + signedUrlLifetimeSeconds,
      resource_type: attachment.cloudinaryResourceType,
      type: deliveryType,
    });
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.redirect(302, downloadUrl);
  });

  return router;
}

async function assertTicketAccess(ticketId: string, request: Request, supportOnly: boolean) {
  if (useInMemoryStore()) {
    const ticket = store.tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
    if (!supportOnly && ticket.requesterId !== request.auth!.id && request.auth!.role.code === "EMPLOYEE") {
      throw new AuthError("Anda tidak memiliki akses ke tiket ini", 403, "FORBIDDEN");
    }
    return;
  }
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: { id: true, requesterId: true },
  });
  if (!ticket) throw new AuthError("Tiket tidak ditemukan", 404, "TICKET_NOT_FOUND");
  if (!supportOnly && ticket.requesterId !== request.auth!.id && request.auth!.role.code === "EMPLOYEE") {
    throw new AuthError("Anda tidak memiliki akses ke tiket ini", 403, "FORBIDDEN");
  }
}

function getCloudinaryClient() {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AuthError("Cloudinary belum dikonfigurasi.", 503, "CLOUDINARY_NOT_CONFIGURED");
  }
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  return cloudinary;
}

function getFileType(fileName: string, mimeType: string) {
  const fileType = supportedFiles[extname(fileName).toLowerCase()];
  if (!fileType || !fileType.mimeTypes.includes(mimeType)) {
    throw new AuthError("Jenis file tidak didukung", 400, "UNSUPPORTED_FILE_TYPE");
  }
  return fileType;
}

function sanitizeFileName(fileName: string) {
  return fileName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").trim().slice(0, 255) || "attachment";
}

async function getCloudinaryResource(
  cloud: typeof cloudinary,
  publicId: string,
  resourceType: "image" | "raw",
): Promise<CloudinaryResource> {
  try {
    return await cloud.api.resource(publicId, { resource_type: resourceType, type: deliveryType });
  } catch (error) {
    if (getCloudinaryErrorStatus(error) === 404) {
      throw new AuthError("Upload Cloudinary belum ditemukan", 400, "CLOUDINARY_UPLOAD_NOT_FOUND");
    }
    console.error("Cloudinary asset verification failed", error);
    throw new AuthError("Cloudinary gagal memverifikasi file", 502, "CLOUDINARY_VERIFICATION_FAILED");
  }
}

async function deleteCloudinaryAsset(cloud: typeof cloudinary, publicId: string, resourceType: "image" | "raw") {
  try {
    await cloud.uploader.destroy(publicId, { resource_type: resourceType, type: deliveryType, invalidate: true });
  } catch (error) {
    console.error(`Cloudinary cleanup failed for ${publicId}`, error);
  }
}

function getCloudinaryErrorStatus(error: unknown) {
  if (typeof error !== "object" || error === null || !("http_code" in error)) return undefined;
  return error.http_code;
}
