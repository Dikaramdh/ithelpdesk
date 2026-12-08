import type { Role, UserStatus } from "@prisma/client";

export type NotificationPreferences = {
  ticket: boolean;
  comment: boolean;
  finished: boolean;
};

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  employeeNumber: string;
  phone?: string | null;
  status: UserStatus;
  role: Pick<Role, "code" | "name">;
  department: { code: string; name: string } | null;
  notificationPreferences?: NotificationPreferences;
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
