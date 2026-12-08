import express from "express";
import { corsMiddleware } from "./middleware/cors";
import { healthRouter, readinessRouter } from "./routes/health";
import { authRouter } from "./routes/auth";
import { supportTicketAttachmentRouter, ticketAttachmentRouter } from "./routes/ticket-attachments";
import { userRouter } from "./routes/users";
import { errorHandler } from "./middleware/error-handler";

export const app = express();

app.use(corsMiddleware);
app.use(express.json());
app.use("/health", healthRouter);
app.get("/api/baru", (_request, response) => {
  response.json({ status: "ok", service: "jagat-satwa-helpdesk-api", basePath: "/api/baru" });
});
app.use("/api/baru/health", readinessRouter);
app.use("/api/baru/auth", authRouter);
app.use("/api/baru/users", userRouter);
app.use("/api/baru/tickets", ticketAttachmentRouter);
app.use("/api/baru/support/tickets", supportTicketAttachmentRouter);

app.use((_request, response) => {
  response.status(404).json({ message: "Route tidak ditemukan" });
});

app.use(errorHandler);
