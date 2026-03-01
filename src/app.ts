import express from "express";
import cors from "cors";
import { requireAuth } from "./middleware/auth";
import { intentsRouter } from "./routes/intents";
import { videosRouter } from "./routes/videos";
import { preferencesRouter } from "./routes/preferences";
import { sessionsRouter } from "./routes/sessions";
import { watchEventsRouter } from "./routes/watchEvents";
import { webhooksRouter } from "./routes/webhooks";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", message: "FocusTube API" });
});

app.get("/me", requireAuth, (req, res) => {
  const user = (req as express.Request & { user: { id: string; email?: string } }).user;
  res.json({ id: user.id, email: user.email });
});

app.use("/intents", requireAuth, intentsRouter);
app.use("/videos", requireAuth, videosRouter);
app.use("/preferences", requireAuth, preferencesRouter);
app.use("/sessions", requireAuth, sessionsRouter);
app.use("/watch-events", requireAuth, watchEventsRouter);
app.use("/webhooks", webhooksRouter);

export { app };
