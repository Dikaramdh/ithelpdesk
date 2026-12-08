import express from "express";
import { corsMiddleware } from "./middleware/cors";
import { healthRouter, readinessRouter } from "./routes/health";
import { authRouter } from "./routes/auth";
import { notificationRouter } from "./routes/notifications";
import { supportTicketAttachmentRouter, ticketAttachmentRouter } from "./routes/ticket-attachments";
import { ticketRouter } from "./routes/tickets";
import { userRouter } from "./routes/users";
import { errorHandler } from "./middleware/error-handler";

export const app = express();

app.use(corsMiddleware);
app.use(express.json());
app.use("/health", healthRouter);
app.get("/api", (_request, response) => {
  response.json({ status: "ok", service: "jagat-satwa-helpdesk-api", basePath: "/api" });
});
app.use("/api/health", readinessRouter);
app.use("/api/auth", authRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/users", userRouter);
app.use("/api/tickets", ticketRouter);
app.use("/api/tickets", ticketAttachmentRouter);
app.use("/api/support/tickets", supportTicketAttachmentRouter);

app.use((_request, response) => {
  response.status(404).json({ message: "Route tidak ditemukan" });
});

app.use(errorHandler);

export default app;
