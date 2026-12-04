import { Router } from "express";
import { translateSchema, type TranslateResponse } from "@workspace/api-zod";
import { env } from "../env";
import type { Auth } from "../lib/auth";
import { logger } from "../lib/logger";
import { LANGUAGE_NAMES, openai } from "../lib/openai";
import { rateLimit } from "../lib/rate-limit";

const cache = new Map<string, string>();
const MAX_CACHE = 20_000;

async function translate(texts: string[], target: string): Promise<string[]> {
  const completion = await openai!.chat.completions.create({
    model: env.translateModel,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `Translate each string in the "texts" array into ${LANGUAGE_NAMES[target]} for an Indian farming app.
Keep numbers, currency, emoji, brand names and {placeholders} unchanged.
Return JSON: {"translations": [...]} with the same length and order.`,
      },
      { role: "user", content: JSON.stringify({ texts }) },
    ],
  });
  const parsed = JSON.parse(completion.choices[0]?.message.content ?? "{}") as { translations?: unknown };
  const out = parsed.translations;
  if (!Array.isArray(out) || out.length !== texts.length || !out.every((t) => typeof t === "string"))
    throw new Error("translation reply had the wrong shape");
  return out as string[];
}

export const translateRouter = (auth: Auth) => Router().post(
  "/translate",
  auth.require,
  rateLimit(env.aiRateLimit * 2),
  async (req, res) => {
    const body = translateSchema.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "invalid_input" });
    const { texts, target } = body.data;
    const originals: TranslateResponse = { translations: texts, translated: false };
    if (target === "en") return void res.json({ translations: texts, translated: true });

    const key = (t: string) => `${target}\u0000${t}`;
    const missing = [...new Set(texts.filter((t) => t.trim() && !cache.has(key(t))))];
    const fresh = new Map<string, string>();
    if (missing.length) {
      if (!openai) return void res.json(originals);
      try {
        (await translate(missing, target)).forEach((t, i) => fresh.set(missing[i]!, t));
      } catch (err) {
        logger.warn({ message: (err as Error).message }, "translation failed");
        return void res.json(originals);
      }
    }
    const translations = texts.map((t) => fresh.get(t) ?? cache.get(key(t)) ?? t);
    for (const [source, result] of fresh) {
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
      cache.set(key(source), result);
    }
    res.json({ translations, translated: true } satisfies TranslateResponse);
  },
);
