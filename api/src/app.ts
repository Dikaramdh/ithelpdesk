import express from "express";
import { corsMiddleware } from "./middleware/cors";
import { healthRouter, readinessRouter } from "./routes/health";
import { authRouter } from "./routes/auth";
import { notificationRouter } from "./routes/notifications";
import { supportTicketAttachmentRouter, ticketAttachmentRouter } from "./routes/ticket-attachments";
import { ticketCategoryRouter, ticketRouter } from "./routes/tickets";
import { knowledgeRouter } from "./routes/knowledge";
import { supportRouter } from "./routes/support";
import { headRouter } from "./routes/head";
import { adminRouter } from "./routes/admin";
import { userRouter } from "./routes/users";
import { errorHandler } from "./middleware/error-handler";

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((_request, response, next) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader("X-Frame-Options", "SAMEORIGIN");
  next();
});
app.use(corsMiddleware);
app.use(express.json({ limit: "15mb" }));
app.use("/health", healthRouter);
app.get("/api", (_request, response) => {
  response.json({ status: "ok", service: "jagat-satwa-helpdesk-api", basePath: "/api" });
});
app.use("/api/health", readinessRouter);
app.use("/api/auth", authRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/users", userRouter);
app.use("/api/ticket-categories", ticketCategoryRouter);
app.use("/api/tickets", ticketRouter);
app.use("/api/tickets", ticketAttachmentRouter);
app.use("/api/knowledge", knowledgeRouter);
app.use("/api/support/tickets", supportTicketAttachmentRouter);
app.use("/api/support", supportRouter);
app.use("/api/head", headRouter);
app.use("/api/admin", adminRouter);

app.use((_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Route tidak ditemukan" } });
});

app.use(errorHandler);

export default app;
