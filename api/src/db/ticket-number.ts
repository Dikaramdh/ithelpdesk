import { Prisma } from "@prisma/client";

/**
 * Dipanggil di dalam prisma.$transaction saat membuat tiket.
 * UPDATE ... RETURNING mengunci baris sequence sehingga aman terhadap request paralel.
 */
export async function nextTicketNumber(
  transaction: Prisma.TransactionClient,
  year = new Date().getFullYear(),
): Promise<string> {
  const rows = await transaction.$queryRaw<Array<{ nextValue: number }>>(Prisma.sql`
    UPDATE "TicketNumberSequence"
    SET "nextValue" = "nextValue" + 1, "updatedAt" = NOW()
    WHERE "id" = 1
    RETURNING "nextValue" - 1 AS "nextValue"
  `);
  const sequence = rows[0]?.nextValue;
  if (!sequence) throw new Error("Ticket number sequence is not initialized");
  return `JSN-${year}-${String(sequence).padStart(6, "0")}`;
}
