import type { AuthenticatedUser } from "./types";

export function presentUser(user: AuthenticatedUser) {
  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    status: user.status,
    role: user.role,
    department: user.department,
    notificationPreferences: user.notificationPreferences ?? {
      ticket: true,
      comment: true,
      finished: true,
    },
  };
}
