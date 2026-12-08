import { Router } from "express";
import { resetPasswordSchema, userIdParamSchema } from "../auth/schemas";
import { presentUser } from "../auth/present-user";
import { resetPassword } from "../auth/service";
import { requireAuth } from "../middleware/auth";
import { requireRoles } from "../middleware/roles";
import { prisma } from "../db/prisma";

export const userRouter = Router();

userRouter.put("/:userId/reset-password", requireAuth, requireRoles("SUPERADMIN"), async (request, response) => {
  const { userId } = userIdParamSchema.parse(request.params);
  const { password } = resetPasswordSchema.parse(request.body);
  await resetPassword(userId, password);
  response.json({ data: { message: "Password pengguna berhasil direset dan sesi lama dicabut." } });
});

userRouter.get("/:userId", requireAuth, requireRoles("SUPERADMIN", "HEAD_IT"), async (request, response) => {
  const { userId } = userIdParamSchema.parse(request.params);
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { role: { select: { code: true, name: true } }, department: { select: { code: true, name: true } } } });
  if (!user) return response.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Pengguna tidak ditemukan" } });
  response.json({ data: { user: presentUser(user) } });
});
