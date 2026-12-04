import { Router } from "express";
import { canonicalState, districtKey, type NearbyPrice, type NearbyPricesResponse, type Price, type PriceCategory, type PricesResponse } from "@workspace/api-zod";
import { samplePrices } from "../data/mandi-prices";
import { covered, kilometres, placeAt, type Point } from "../data/market-places";
import { env } from "../env";
import { logger } from "../lib/logger";

// data.gov.in: "Current daily price of various commodities from various markets (Mandi)"
const RESOURCE = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070";
const PAGE = 2000;
/** Pages asked for at the same time. */
const PARALLEL = 3;
const FRESH_FOR = 30 * 60_000;
const RETRY_AFTER = 5 * 60_000;

const CATEGORY_WORDS: [PriceCategory, RegExp][] = [
  ["pulses", /gram|dal\b|arhar|tur\b|moong|urad|lentil|masur|chana|peas \(dry\)/i],
  ["oilseeds", /groundnut|mustard|soya|sunflower|sesam|castor|copra|linseed|safflower/i],
  ["spices", /(?<!green )chill?i|turmeric|cumm?in|pepper|cardamom|corr?iander ?seed|clove|ginger ?\(dry\)|ajwan|methi seed/i],
  ["grains", /wheat|paddy|rice|maize|bajra|jowar|ragi|barley|millet/i],
  ["fruits", /apple|banana|mango|orange|grape|papaya|pomegranate|guava|lemon|melon|pineapple|sapota|mousambi/i],
  ["vegetables", /tomato|onion|potato|brinjal|cabbage|cauliflower|gourd|bhindi|carrot|beans|chill|garlic|ginger|spinach|radish|pumpkin|cucumber|peas|capsicum|beetroot|drumstick/i],
];

export const categorise = (crop: string): PriceCategory =>
  CATEGORY_WORDS.find(([, words]) => words.test(crop))?.[0] ?? "other";

/** Feed names for crops the app knows by a shorter one, so followed crops and translations match. */
const CROP_ALIASES: Record<string, string> = {
  "paddy(common)": "Paddy",
  "paddy(fine/superfine/grade a)": "Paddy",
  "ragi(finger millet)": "Ragi",
  "bajra(pearl millet/cumbu)": "Bajra",
  "jowar(sorghum)": "Jowar",
  "barley(jau)": "Barley",
  "red gram/arhar/tur(whole)": "Tur (Arhar)",
  "bengal gram(gram)(whole)": "Chana",
  "green gram(moong)(whole)": "Moong",
  "black gram(urd beans)(whole)": "Urad",
  "lentil(masur)(whole)": "Masoor",
  soyabean: "Soybean",
  "sunflower/sunflower seed": "Sunflower",
  "sesamum(sesame,gingelly,til)": "Sesame",
  "castor seed": "Castor",
  "arecanut(betelnut/supari)": "Arecanut",
  cashewnuts: "Cashew",
  "dry chillies": "Dry Chilli",
  "chili red": "Dry Chilli",
  "cummin seed(jeera)": "Cumin",
  "black pepper": "Black Pepper",
  "corriander seed": "Coriander",
  "ginger(green)": "Ginger",
  "chikoos(sapota)": "Sapota",
  "green peas": "Peas",
  "peas wet": "Peas",
  "mango(raw-ripe)": "Mango",
};

export type FeedRecord = Record<string, string | number | undefined>;

export function toPrice(r: FeedRecord, i: number): Price {
  const commodity = String(r.commodity ?? "").trim();
  const crop = CROP_ALIASES[commodity.toLowerCase()] ?? commodity;
  const state = String(r.state ?? "").trim();
  const variety = String(r.variety ?? "").trim();
  return {
    id: `live-${i}`,
    crop,
    // Left out when it only repeats the crop or says nothing.
    variety: /^other$/i.test(variety) || [crop, commodity].some((n) => n.toLowerCase() === variety.toLowerCase()) ? "" : variety,
    category: categorise(commodity),
    state: canonicalState(state) || state,
    district: String(r.district ?? "").trim(),
    market: String(r.market ?? ""),
    minPrice: Number(r.min_price),
    maxPrice: Number(r.max_price),
    modalPrice: Number(r.modal_price),
    trend: null,
    date: String(r.arrival_date ?? ""),
  };
}

async function fetchPage(offset: number, tries = 3): Promise<{ total: number; records: FeedRecord[] }> {
  const url = `${RESOURCE}?${new URLSearchParams({ "api-key": env.dataGovKey!, format: "json", limit: String(PAGE), offset: String(offset) })}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(45_000) });
    if (!res.ok) throw new Error(`data.gov.in responded ${res.status}`);
    const body = (await res.json()) as { total?: number; records?: FeedRecord[] };
    // Every page asked for lies within the feed, so an empty one is a hiccup.
    if (!body.records?.length) throw new Error("data.gov.in returned no records");
    return { total: Number(body.total ?? 0), records: body.records };
  } catch (err) {
    // The service drops a connection now and then.
    if (tries > 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      return fetchPage(offset, tries - 1);
    }
    throw err;
  }
}

/** The whole day's feed, which is far longer than one page. */
async function fetchLive(): Promise<Price[]> {
  const first = await fetchPage(0);
  const records = first.records;
  const offsets: number[] = [];
  for (let offset = PAGE; offset < first.total; offset += PAGE) offsets.push(offset);
  for (let i = 0; i < offsets.length; i += PARALLEL)
    for (const page of await Promise.all(offsets.slice(i, i + PARALLEL).map((o) => fetchPage(o)))) records.push(...page.records);
  // Rows that differ only in grade would look like the same entry twice.
  const seen = new Set<string>();
  const items = records.map(toPrice).filter((p) => {
    const key = [p.crop, p.variety, p.state, p.market, p.minPrice, p.maxPrice, p.modalPrice, p.date].join("|");
    return p.crop && p.modalPrice > 0 && !seen.has(key) && Boolean(seen.add(key));
  });
  if (!items.length) throw new Error("data.gov.in returned no records");
  return items.sort((a, b) => a.crop.localeCompare(b.crop) || a.state.localeCompare(b.state) || a.market.localeCompare(b.market));
}

/** The farmer's own district first, then the rest of their state, then everywhere else. */
export function nearestFirst(items: Price[], state: string, district: string): Price[] {
  const home = state.toLowerCase();
  const key = districtKey(district);
  // District names repeat between states, so the state has to agree as well.
  const rank = (p: Price) => (p.state.toLowerCase() !== home ? 2 : key && districtKey(p.district ?? "") === key ? 0 : 1);
  return [0, 1, 2].flatMap((level) => items.filter((p) => rank(p) === level));
}

/** Beyond this a market is no help to the farmer. */
const WITHIN_REACH = 400;

/**
 * For each crop, the price at the nearest mandi that reported it. Distance is measured from the
 * given point, else from the farmer's district. Where neither can be placed, the district and then
 * the state decide instead.
 */
export function nearestMarkets(items: Price[], crops: string[], state: string, district: string, point: Point | null): NearbyPrice[] {
  const known = point && covered(point) ? point : null;
  const from = known ?? (point ? null : placeAt(state, district));
  return crops.map((crop): NearbyPrice => {
    const rows = items.filter((p) => p.crop === crop);
    if (!from) return { crop, price: nearestFirst(rows, state, district)[0] ?? null, km: null };
    let best: NearbyPrice = { crop, price: null, km: null };
    for (const price of rows) {
      const at = placeAt(price.state, price.market, price.district ?? "");
      if (!at) continue;
      const km = kilometres(from, at);
      if (km <= WITHIN_REACH && (best.km === null || km < best.km)) best = { crop, price, km };
    }
    return best.km === null ? best : { ...best, km: Math.round(best.km) };
  });
}

interface Loaded { until: number; items: Price[]; source: PricesResponse["source"] }

let cache: Loaded | null = null;
let loading: Promise<Loaded> | null = null;

function refresh() {
  loading ??= fetchLive()
    .then((items): Loaded => (cache = { until: Date.now() + FRESH_FOR, items, source: "live" }))
    .catch((err: Error) => {
      logger.warn({ message: err.message }, "live prices unavailable");
      // Yesterday's real prices beat made-up ones.
      const kept = cache?.source === "live" ? cache : { items: samplePrices(), source: "sample" as const };
      return (cache = { ...kept, until: Date.now() + RETRY_AFTER });
    })
    .finally(() => (loading = null));
  return loading;
}

async function load(): Promise<{ items: Price[]; source: PricesResponse["source"] }> {
  if (!env.dataGovKey) return { items: samplePrices(), source: "sample" };
  if (!cache) return refresh();
  // Old prices are served at once while newer ones are fetched behind them.
  if (Date.now() > cache.until) void refresh();
  return cache;
}

/** Fetches at start-up, so the first visitor does not wait for the whole feed. */
export const warmPrices = () => void load();

export const pricesRouter = Router();

pricesRouter.get("/prices/nearby", async (req, res) => {
  const text = (key: string) => (typeof req.query[key] === "string" ? (req.query[key] as string) : "");
  const crops = text("only").split("|").filter(Boolean).slice(0, 40);
  const [lat, lon] = [Number(text("lat") || NaN), Number(text("lon") || NaN)];
  const point: Point | null = Number.isFinite(lat) && Number.isFinite(lon) ? [lat, lon] : null;
  const { items, source } = await load();
  const body: NearbyPricesResponse = { source, items: nearestMarkets(items, crops, text("state"), text("district"), point) };
  res.json(body);
});

pricesRouter.get("/prices", async (req, res) => {
  const text = (key: string) => (typeof req.query[key] === "string" ? (req.query[key] as string) : "");
  const [state, category, crop, prefer] = ["state", "category", "crop", "prefer"].map((key) => text(key).toLowerCase());
  // "only" lists exact crop names; sending it empty asks for none.
  const only = typeof req.query.only === "string" ? text("only").split("|").filter(Boolean) : null;
  const limit = Math.min(Math.max(Math.trunc(Number(text("limit"))) || 60, 1), 2000);
  const { items, source } = await load();

  const inState = items.filter((p) => !state || p.state.toLowerCase() === state);
  const chosen = districtKey(text("in"));
  const inScope = inState.filter((p) => (!chosen || districtKey(p.district ?? "") === chosen) && (!category || p.category === category));
  const wanted = only && new Set(only);
  let matches = inScope.filter((p) => (!wanted || wanted.has(p.crop)) && (!crop || p.crop.toLowerCase().includes(crop)));
  if (prefer) matches = nearestFirst(matches, prefer, text("district"));
  const body: PricesResponse = {
    source,
    states: [...new Set(items.map((p) => p.state))].sort(),
    districts: state ? [...new Set(inState.flatMap((p) => p.district || []))].sort() : [],
    crops: [...new Set(inScope.map((p) => p.crop))].sort(),
    total: matches.length,
    items: matches.slice(0, limit),
  };
  res.json(body);
});
