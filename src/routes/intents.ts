import { Router, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL ?? "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export const intentsRouter = Router();

intentsRouter.post("/", async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string } }).user;
  const { topic, session_length } = req.body;

  if (!topic || typeof topic !== "string" || !topic.trim()) {
    res.status(400).json({ error: "Topic is required" });
    return;
  }

  const sessionLength = session_length ?? 25;
  if (typeof sessionLength !== "number" || sessionLength < 1 || sessionLength > 120) {
    res.status(400).json({ error: "Session length must be between 1 and 120 minutes" });
    return;
  }

  const { data, error } = await supabase
    .from("intents")
    .insert({
      user_id: user.id,
      topic: topic.trim(),
      session_length: sessionLength,
    })
    .select()
    .single();

  if (error) {
    console.error("Intent insert error:", error);
    res.status(500).json({ error: "Failed to create intent" });
    return;
  }

  res.status(201).json(data);
});

intentsRouter.get("/recent", async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string } }).user;
  const limit = Math.min(Number.parseInt(req.query.limit as string, 10) || 10, 20);

  const { data, error } = await supabase
    .from("intents")
    .select("id, topic, session_length, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Intent fetch error:", error);
    res.status(500).json({ error: "Failed to fetch intents" });
    return;
  }

  res.json(data);
});
