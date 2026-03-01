import { Router, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL ?? "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export const watchEventsRouter = Router();

watchEventsRouter.post("/", async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string } }).user;
  const body = req.body as {
    session_id?: string;
    video_id?: string;
    topic?: string;
    event_type?: string;
    watch_duration?: number;
  };

  const { session_id, video_id, topic, event_type, watch_duration } = body;

  if (!video_id || typeof video_id !== "string" || !video_id.trim()) {
    res.status(400).json({ error: "video_id is required" });
    return;
  }
  if (!topic || typeof topic !== "string" || !topic.trim()) {
    res.status(400).json({ error: "topic is required" });
    return;
  }
  if (!event_type || !["started", "completed"].includes(event_type)) {
    res.status(400).json({ error: "event_type must be 'started' or 'completed'" });
    return;
  }

  const payload: Record<string, unknown> = {
    user_id: user.id,
    video_id: video_id.trim(),
    topic: topic.trim(),
    event_type,
    watch_duration: event_type === "completed" ? Math.max(0, watch_duration ?? 0) : 0,
  };

  if (session_id && typeof session_id === "string") {
    payload.session_id = session_id;
  }

  const { data, error } = await supabase
    .from("watch_events")
    .insert(payload)
    .select("id, event_type, created_at")
    .single();

  if (error) {
    console.error("Watch event error:", error);
    res.status(500).json({ error: "Failed to record watch event" });
    return;
  }

  res.status(201).json(data);
});
