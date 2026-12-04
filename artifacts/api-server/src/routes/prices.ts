import { Router } from "express";
import type { Price, PriceCategory, PricesResponse } from "@workspace/api-zod";
import { samplePrices } from "../data/mandi-prices";
import { env } from "../env";
import { logger } from "../lib/logger";

// data.gov.in: "Current daily price of various commodities from various markets (Mandi)"
const RESOURCE = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070";

const CATEGORY_WORDS: [PriceCategory, RegExp][] = [
  ["pulses", /gram|dal\b|arhar|tur\b|moong|urad|lentil|masur|chana|peas \(dry\)/i],
  ["oilseeds", /groundnut|mustard|soya|sunflower|sesam|castor|copra|linseed|safflower/i],
  ["spices", /(?<!green )chill?i|turmeric|cumin|pepper|cardamom|coriander ?seed|clove|ginger \(dry\)|ajwan|methi seed/i],
  ["grains", /wheat|paddy|rice|maize|bajra|jowar|ragi|barley|millet/i],
  ["fruits", /apple|banana|mango|orange|grape|papaya|pomegranate|guava|lemon|melon|pineapple|sapota|mousambi/i],
  ["vegetables", /tomato|onion|potato|brinjal|cabbage|cauliflower|gourd|bhindi|carrot|beans|chill|garlic|ginger|spinach|radish|pumpkin|cucumber|peas|capsicum|beetroot|drumstick/i],
];

export const categorise = (crop: string): PriceCategory =>
  CATEGORY_WORDS.find(([, words]) => words.test(crop))?.[0] ?? "other";

type Record_ = Record<string, string | number>;

async function fetchLive(): Promise<Price[]> {
  const url = `${RESOURCE}?${new URLSearchParams({ "api-key": env.dataGovKey!, format: "json", limit: "2000" })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`data.gov.in responded ${res.status}`);
  const body = (await res.json()) as { records?: Record_[] };
  const items = (body.records ?? []).map((r, i): Price => ({
    id: `live-${i}`,
    crop: String(r.commodity ?? ""),
    category: categorise(String(r.commodity ?? "")),
    state: String(r.state ?? ""),
    market: String(r.market ?? ""),
    minPrice: Number(r.min_price),
    maxPrice: Number(r.max_price),
    modalPrice: Number(r.modal_price),
    trend: null,
    date: String(r.arrival_date ?? ""),
  }));
  if (!items.length) throw new Error("data.gov.in returned no records");
  return items;
}

let cache: { at: number; items: Price[]; source: PricesResponse["source"] } | null = null;

async function load() {
  if (cache && Date.now() - cache.at < 30 * 60_000) return cache;
  if (env.dataGovKey) {
    try {
      return (cache = { at: Date.now(), items: await fetchLive(), source: "live" });
    } catch (err) {
      logger.warn({ message: (err as Error).message }, "live prices unavailable");
      if (cache?.source === "live") return cache;
      // retry in about 5 minutes
      return (cache = { at: Date.now() - 25 * 60_000, items: samplePrices(), source: "sample" });
    }
  }
  return { at: Date.now(), items: samplePrices(), source: "sample" as const };
}

export const pricesRouter = Router().get("/prices", async (req, res) => {
  const text = (key: string) => (typeof req.query[key] === "string" ? (req.query[key] as string).toLowerCase() : "");
  const [state, category, crop] = [text("state"), text("category"), text("crop")];
  const { items, source } = await load();
  const body: PricesResponse = {
    source,
    states: [...new Set(items.map((p) => p.state))].sort(),
    items: items.filter(
      (p) =>
        (!state || p.state.toLowerCase() === state) &&
        (!category || p.category === category) &&
        (!crop || p.crop.toLowerCase().includes(crop)),
    ),
  };
  res.json(body);
});
