import { z } from "zod";

const passwordSchema = z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter");

export const loginSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Password wajib diisi"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
}).refine((data) => data.currentPassword !== data.newPassword, {
  message: "Password baru harus berbeda dari password lama",
  path: ["newPassword"],
});

export const resetPasswordSchema = z.object({ password: passwordSchema });
export const userIdParamSchema = z.object({ userId: z.string().uuid() });
