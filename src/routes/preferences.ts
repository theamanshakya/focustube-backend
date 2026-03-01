import { Router, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL ?? "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export type PreferencesPayload = {
  block_shorts?: boolean;
  max_duration?: number | null;
  min_duration?: number | null;
  allowed_channels?: string[];
  blocked_keywords?: string[];
  default_session_length?: number | null;
};

export const preferencesRouter = Router();

preferencesRouter.get("/", async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string } }).user;

  const { data, error } = await supabase
    .from("preferences")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (error && error.code !== "PGRST116") {
    console.error("Preferences fetch error:", error);
    res.status(500).json({ error: "Failed to fetch preferences" });
    return;
  }

  if (!data) {
    res.json({
      block_shorts: true,
      max_duration: null,
      min_duration: null,
      allowed_channels: [],
      blocked_keywords: [],
      default_session_length: 25,
    });
    return;
  }

  res.json({
    block_shorts: data.block_shorts ?? true,
    max_duration: data.max_duration,
    min_duration: data.min_duration,
    allowed_channels: data.allowed_channels ?? [],
    blocked_keywords: data.blocked_keywords ?? [],
    default_session_length: data.default_session_length ?? 25,
  });
});

preferencesRouter.put("/", async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string } }).user;
  const body = req.body as PreferencesPayload;

  const payload: Record<string, unknown> = {
    user_id: user.id,
    updated_at: new Date().toISOString(),
  };

  if (typeof body.block_shorts === "boolean") {
    payload.block_shorts = body.block_shorts;
  }
  if (body.max_duration !== undefined) {
    payload.max_duration =
      body.max_duration == null ? null : Math.max(1, Math.min(480, body.max_duration));
  }
  if (body.min_duration !== undefined) {
    payload.min_duration =
      body.min_duration == null ? null : Math.max(1, Math.min(480, body.min_duration));
  }
  if (Array.isArray(body.allowed_channels)) {
    payload.allowed_channels = body.allowed_channels
      .map((c) => String(c).trim())
      .filter(Boolean);
  }
  if (Array.isArray(body.blocked_keywords)) {
    payload.blocked_keywords = body.blocked_keywords
      .map((k) => String(k).trim())
      .filter(Boolean);
  }
  if (body.default_session_length !== undefined) {
    payload.default_session_length =
      body.default_session_length == null
        ? 25
        : Math.max(5, Math.min(120, body.default_session_length));
  }

  const { data, error } = await supabase
    .from("preferences")
    .upsert(payload, {
      onConflict: "user_id",
    })
    .select()
    .single();

  if (error) {
    console.error("Preferences upsert error:", error);
    res.status(500).json({ error: "Failed to save preferences" });
    return;
  }

  res.json({
    block_shorts: data.block_shorts ?? true,
    max_duration: data.max_duration,
    min_duration: data.min_duration,
    allowed_channels: data.allowed_channels ?? [],
    blocked_keywords: data.blocked_keywords ?? [],
    default_session_length: data.default_session_length ?? 25,
  });
});
