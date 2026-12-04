import { Router } from "express";
import { ttsSchema } from "@workspace/api-zod";
import { env } from "../env";
import type { Auth } from "../lib/auth";
import { logger } from "../lib/logger";
import { openai } from "../lib/openai";
import { rateLimit } from "../lib/rate-limit";

export const ttsRouter = (auth: Auth) => Router().get("/tts", auth.require, rateLimit(env.aiRateLimit), async (req, res) => {
  if (!openai) return void res.status(503).json({ error: "ai_not_configured" });
  const query = ttsSchema.safeParse(req.query);
  if (!query.success) return void res.status(400).json({ error: "invalid_input" });
  try {
    const speech = await openai.audio.speech.create({
      model: env.ttsModel,
      voice: "alloy",
      input: query.data.text,
      response_format: "mp3",
    });
    res.type("audio/mpeg").send(Buffer.from(await speech.arrayBuffer()));
  } catch (err) {
    logger.error({ message: (err as Error).message }, "speech failed");
    res.status(502).json({ error: "ai_failed" });
  }
});
