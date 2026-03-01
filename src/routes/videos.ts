import { Router, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";
import { searchVideos } from "../services/youtube.service";

const supabaseUrl = process.env.SUPABASE_URL ?? "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export const videosRouter = Router();

videosRouter.get("/", async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string } }).user;
  const intentId = req.query.intentId as string | undefined;
  const topic = req.query.topic as string | undefined;

  let searchTopic: string;

  if (intentId) {
    const { data: intent, error } = await supabase
      .from("intents")
      .select("topic")
      .eq("id", intentId)
      .eq("user_id", user.id)
      .single();

    if (error || !intent) {
      res.status(404).json({ error: "Intent not found" });
      return;
    }
    searchTopic = intent.topic;
  } else if (topic?.trim()) {
    searchTopic = topic.trim();
  } else {
    res.status(400).json({ error: "Provide intentId or topic" });
    return;
  }

  const { data: prefs } = await supabase
    .from("preferences")
    .select("block_shorts, max_duration, min_duration, allowed_channels, blocked_keywords")
    .eq("user_id", user.id)
    .single();

  let blockShorts = prefs?.block_shorts ?? true;
  if (req.query.blockShorts === "true") blockShorts = true;
  else if (req.query.blockShorts === "false") blockShorts = false;

  let maxDurationVal: number | undefined;
  if (req.query.maxDuration != null) {
    maxDurationVal = Number.parseInt(req.query.maxDuration as string, 10) * 60;
  } else if (prefs?.max_duration != null) {
    maxDurationVal = prefs.max_duration * 60;
  }

  let minDurationVal: number | undefined;
  if (req.query.minDuration != null) {
    minDurationVal = Number.parseInt(req.query.minDuration as string, 10) * 60;
  } else if (prefs?.min_duration != null) {
    minDurationVal = prefs.min_duration * 60;
  }

  const filters: Parameters<typeof searchVideos>[1] = {
    blockShorts,
    maxResults: 15,
  };
  if (maxDurationVal != null) filters.maxDuration = maxDurationVal;
  if (minDurationVal != null) filters.minDuration = minDurationVal;
  if (prefs?.allowed_channels?.length) {
    filters.allowedChannels = prefs.allowed_channels;
  }
  if (prefs?.blocked_keywords?.length) {
    filters.blockedKeywords = prefs.blocked_keywords;
  }

  try {
    const videos = await searchVideos(searchTopic, filters);
    res.json({ videos, topic: searchTopic });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch videos";
    console.error("YouTube search error:", err);

    const isQuotaError =
      /quota|403|rateLimit|resourceExhausted/i.test(message);
    if (isQuotaError) {
      res.status(503).json({
        error: "youtube_quota_exceeded",
        message: "Video search temporarily unavailable. Please try again later.",
      });
      return;
    }

    res.status(500).json({
      error: message.includes("YOUTUBE_API_KEY") ? "server_config_error" : "fetch_failed",
      message,
    });
  }
});
