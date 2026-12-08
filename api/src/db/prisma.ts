import { PrismaClient } from "@prisma/client";
import { hasConfiguredDatabaseUrl } from "./store";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createMockPrisma(): PrismaClient {
  console.warn("[AI Studio] Database not connected — using mock");
  const noOpModel = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (args?: { data?: Record<string, unknown> }) => args?.data ?? {},
    createMany: async () => ({ count: 0 }),
    update: async (args?: { data?: Record<string, unknown> }) => args?.data ?? {},
    updateMany: async () => ({ count: 0 }),
    upsert: async (args?: { create?: Record<string, unknown> }) => args?.create ?? {},
    delete: async () => ({}),
    deleteMany: async () => ({ count: 0 }),
    count: async () => 0,
  };

  const client = new Proxy(
    {
      $queryRaw: async () => [],
      $executeRaw: async () => 0,
      $connect: async () => undefined,
      $disconnect: async () => undefined,
      $transaction: async (arg: unknown) => {
        if (typeof arg === "function") {
          return (arg as (tx: PrismaClient) => Promise<unknown>)(client as unknown as PrismaClient);
        }
        if (Array.isArray(arg)) {
          return Promise.all(arg);
        }
        return [];
      },
    } as Record<string, unknown>,
    {
      get(target, prop) {
        if (typeof prop === "string" && prop in target) {
          return target[prop];
        }
        return noOpModel;
      },
    },
  );

  return client as unknown as PrismaClient;
}

function initPrisma(): PrismaClient {
  if (!hasConfiguredDatabaseUrl()) {
    return createMockPrisma();
  }
  try {
    return new PrismaClient();
  } catch {
    return createMockPrisma();
  }
}

export const prisma = globalForPrisma.prisma ?? initPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
