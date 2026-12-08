import type { AuthenticatedUser } from "./types";

export function presentUser(user: AuthenticatedUser) {
  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    email: user.email,
    status: user.status,
    role: user.role,
    department: user.department,
  };
}
