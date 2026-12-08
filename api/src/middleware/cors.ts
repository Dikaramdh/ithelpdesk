import cors from "cors";
import { env } from "../config/env";

export const corsMiddleware = cors({
  origin: env.frontendUrls,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  credentials: true,
});
