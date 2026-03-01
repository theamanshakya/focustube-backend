import { Router, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL ?? "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export const sessionsRouter = Router();

const FREE_SESSION_LIMIT_PER_DAY =
  Number.parseInt(process.env.FREE_SESSION_LIMIT_PER_DAY ?? "3", 10);

sessionsRouter.post("/start", async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string } }).user;
  const { intent_id } = req.body as { intent_id?: string };

  if (!intent_id || typeof intent_id !== "string") {
    res.status(400).json({ error: "intent_id is required" });
    return;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan")
    .eq("id", user.id)
    .single();

  const isPremium = profile?.plan === "premium";

  if (!isPremium) {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();
    const { count } = await supabase
      .from("sessions")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", todayStart)
      .lt("created_at", tomorrowStart);

    if ((count ?? 0) >= FREE_SESSION_LIMIT_PER_DAY) {
      res.status(403).json({
        error: "session_limit_reached",
        message: "Free tier limit reached. Upgrade to Premium for unlimited sessions.",
        limit: FREE_SESSION_LIMIT_PER_DAY,
      });
      return;
    }
  }

  const { data: intent } = await supabase
    .from("intents")
    .select("id, session_length")
    .eq("id", intent_id)
    .eq("user_id", user.id)
    .single();

  if (!intent) {
    res.status(404).json({ error: "Intent not found" });
    return;
  }

  const { data: session, error } = await supabase
    .from("sessions")
    .insert({
      user_id: user.id,
      intent_id: intent.id,
      duration: intent.session_length,
    })
    .select("id, intent_id, start_time, duration")
    .single();

  if (error) {
    console.error("Session start error:", error);
    res.status(500).json({ error: "Failed to start session" });
    return;
  }

  res.status(201).json(session);
});

sessionsRouter.post("/end", async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string } }).user;
  const { session_id } = req.body as { session_id?: string };

  if (!session_id || typeof session_id !== "string") {
    res.status(400).json({ error: "session_id is required" });
    return;
  }

  const { data, error } = await supabase
    .from("sessions")
    .update({ end_time: new Date().toISOString() })
    .eq("id", session_id)
    .eq("user_id", user.id)
    .select("id, end_time")
    .single();

  if (error) {
    console.error("Session end error:", error);
    res.status(500).json({ error: "Failed to end session" });
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json(data);
});
