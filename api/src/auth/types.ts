import type { Role, UserStatus } from "@prisma/client";

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  employeeNumber: string;
  status: UserStatus;
  role: Pick<Role, "code" | "name">;
  department: { code: string; name: string } | null;
};

export type AccessTokenPayload = {
  sub: string;
  email: string;
  role: string;
  type: "access";
};

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedUser;
    }
  }
}
