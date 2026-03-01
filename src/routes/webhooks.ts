import { Router, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL ?? "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const webhookSecret = process.env.REVENUECAT_WEBHOOK_SECRET ?? "";

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export const webhooksRouter = Router();

type RevenueCatEvent = {
  event?: {
    type?: string;
    app_user_id?: string;
    product_id?: string;
    period_type?: string;
  };
};

webhooksRouter.post("/revenuecat", async (req: Request, res: Response) => {
  if (webhookSecret && req.headers["authorization"] !== `Bearer ${webhookSecret}`) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const body = req.body as RevenueCatEvent;
  const userId = body.event?.app_user_id;
  const eventType = body.event?.type;

  if (!userId) {
    res.status(400).json({ error: "Missing app_user_id" });
    return;
  }

  let plan: "free" | "premium" = "free";
  if (
    eventType === "INITIAL_PURCHASE" ||
    eventType === "RENEWAL" ||
    eventType === "PRODUCT_CHANGE" ||
    eventType === "UNCANCELLATION"
  ) {
    plan = "premium";
  } else if (eventType === "CANCELLATION" || eventType === "EXPIRATION") {
    plan = "free";
  } else {
    res.status(200).json({ received: true });
    return;
  }

  const { error } = await supabase
    .from("profiles")
    .update({ plan })
    .eq("id", userId);

  if (error) {
    console.error("Webhook profile update error:", error);
    res.status(500).json({ error: "Failed to update profile" });
    return;
  }

  res.status(200).json({ received: true, plan });
});
