import express from "express";
import { corsMiddleware } from "./middleware/cors";
import { healthRouter } from "./routes/health";
import { authRouter } from "./routes/auth";
import { supportTicketAttachmentRouter, ticketAttachmentRouter } from "./routes/ticket-attachments";
import { userRouter } from "./routes/users";
import { errorHandler } from "./middleware/error-handler";

export const app = express();

app.use(corsMiddleware);
app.use(express.json());
app.use("/health", healthRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/tickets", ticketAttachmentRouter);
app.use("/api/v1/support/tickets", supportTicketAttachmentRouter);

app.use((_request, response) => {
  response.status(404).json({ message: "Route tidak ditemukan" });
});

app.use(errorHandler);
