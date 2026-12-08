import { app } from "./app";
import { env } from "./config/env";

if (require.main === module) {
  app.listen(env.port, () => {
    console.log(`API berjalan di http://localhost:${env.port}`);
  });
}
