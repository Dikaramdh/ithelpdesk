import { app } from "./app";
import { env } from "./config/env";
import { prisma } from "./db/prisma";

if (require.main === module) {
  const server = app.listen(env.port, () => {
    console.log(`API berjalan di http://localhost:${env.port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Menerima sinyal ${signal}, menutup server API...`);
    server.close(async () => {
      await prisma.$disconnect().catch(() => undefined);
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}
