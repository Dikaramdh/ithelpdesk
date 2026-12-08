import { Prisma } from "@prisma/client";

/**
 * Dipanggil di dalam prisma.$transaction saat membuat tiket.
 * UPDATE ... RETURNING mengunci baris sequence sehingga aman terhadap request paralel.
 */
export async function nextTicketNumber(
  transaction: Prisma.TransactionClient,
  year = new Date().getFullYear(),
): Promise<string> {
  // The sequence is seeded in prisma/seed.ts, but production databases may
  // be created from migrations only. Ensure the row exists before advancing
  // it so the first ticket can still be created safely.
  await transaction.ticketNumberSequence.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, nextValue: 1 },
  });

  const rows = await transaction.$queryRaw<Array<{ nextValue: number }>>(Prisma.sql`
    UPDATE "TicketNumberSequence"
    SET "nextValue" = "nextValue" + 1, "updatedAt" = NOW()
    WHERE "id" = 1
    RETURNING "nextValue" - 1 AS "nextValue"
  `);
  const sequence = rows[0]?.nextValue;
  if (!sequence) throw new Error("Ticket number sequence could not be advanced");
  return `JSN-${year}-${String(sequence).padStart(6, "0")}`;
}
