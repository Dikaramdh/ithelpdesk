import { z } from "zod";

const passwordSchema = z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter");

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Password wajib diisi"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
    newPassword: passwordSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "Password baru harus berbeda dari password lama",
    path: ["newPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").transform((value) => value.toLowerCase()),
});

export const completeResetPasswordSchema = z.object({
  token: z.string().trim().min(4, "Kode pemulihan wajib diisi"),
  newPassword: passwordSchema,
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(150).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
});

export const updatePreferencesSchema = z.object({
  ticket: z.boolean(),
  comment: z.boolean(),
  finished: z.boolean(),
});

export const resetPasswordSchema = z.object({ password: passwordSchema });
export const userIdParamSchema = z.object({ userId: z.string().uuid() });
