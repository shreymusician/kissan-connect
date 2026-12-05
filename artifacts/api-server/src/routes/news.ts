import { createHash } from "node:crypto";
import { Router } from "express";
import { XMLParser } from "fast-xml-parser";
import { canonicalState, districtSpellings, type NewsArea, type NewsCategory, type NewsItem } from "@workspace/api-zod";
import { logger } from "../lib/logger";
import { rateLimit } from "../lib/rate-limit";

interface Feed {
  source: string;
  url: string;
}

const NATIONAL: Feed[] = [
  {
    source: "Google News",
    url: "https://news.google.com/rss/search?q=agriculture+farmers+India+when:7d&hl=en-IN&gl=IN&ceid=IN:en",
  },
  { source: "The Hindu", url: "https://www.thehindu.com/sci-tech/agriculture/feeder/default.rss" },
];

/**
 * Bing's search feed finds stories about a named place and carries their pictures. Microsoft allows
 * it for personal, non-commercial use only: a public launch needs their permission or another service.
 */
const search = (words: string): Feed => ({ source: "Bing", url: `https://www.bing.com/news/search?${new URLSearchParams({ q: words, format: "rss", mkt: "en-IN" })}` });

const CATEGORY_WORDS: [NewsCategory, RegExp][] = [
  ["water", /irrigat|reservoir|dam\b|groundwater|canal|water/i],
  ["weather", /monsoon|\brain|weather|cyclone|drought|flood|heatwave|imd\b|frost/i],
  ["market", /price|mandi|market|export|import|msp\b|procure|trade/i],
  ["technology", /tech|drone|\bai\b|digital|app\b|satellite|startup|research/i],
  ["policy", /scheme|policy|government|govt|minist|budget|subsidy|bill\b|court|parliament|protest/i],
];

export const newsCategory = (text: string): NewsCategory =>
  CATEGORY_WORDS.find(([, words]) => words.test(text))?.[0] ?? "crop";

const FARMING =
  /\b(farm|agri|crop|krishi|kisan|raitha|ryot|mandi|apmc|msp\b|irrigat|reservoir|canal|harvest|sowing|paddy|ragi|millet|wheat|maize|cotton|sugarcane|coffee|arecanut|coconut|pepper|cardamom|onion|tomato|horticult|dairy|milk|cattle|livestock|fodder|fertili[sz]er|seed|soil|drought|rain|monsoon|flood|pest|elephant)/i;

/** Whether a story is about farming. A minister's title alone does not make it so. */
const aboutFarming = (text: string) => FARMING.test(text.replace(/agri(culture)? minist\w*/gi, ""));

const mentions = (text: string, names: string[]) => names.some((name) => new RegExp(`(?<![a-z])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z])`, "i").test(text));

const strip = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** The story's own picture, where the feed gives one. Only secure addresses are passed on. */
function picture(item: Record<string, any>, source: string): string | undefined {
  if (source === "Bing") {
    const small = String(item["News:Image"] ?? "").replace(/^http:/, "https:");
    // Bing hands out a thumbnail; the extra settings ask for a wider one.
    return /^https:\/\/www\.bing\.com\/th\?/.test(small) ? `${small}&w=640&h=360&c=14` : undefined;
  }
  const media = [item["media:content"]].flat()[0]?.["@url"];
  return typeof media === "string" && media.startsWith("https://") ? media : undefined;
}

export function parseFeed(xml: string, source: string, area: NewsArea = "india"): NewsItem[] {
  const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", htmlEntities: true }).parse(xml);
  const raw = doc?.rss?.channel?.item ?? [];
  return (Array.isArray(raw) ? raw : [raw]).flatMap((item): NewsItem[] => {
    let url = String(item.link ?? "").trim();
    let title = strip(String(item.title ?? ""));
    if (!title || !/^https?:\/\//.test(url)) return [];
    let publisher = source;
    let summary = strip(String(item.description ?? ""));
    // Google News appends " - Publisher" to titles and repeats the title in the description.
    if (source === "Google News") {
      const cut = title.lastIndexOf(" - ");
      if (cut > 0) [title, publisher] = [title.slice(0, cut), title.slice(cut + 3)];
      summary = "";
    }
    if (source === "Bing") {
      publisher = strip(String(item["News:Source"] ?? "")) || source;
      // Bing's link passes through their site; the article's own address is inside it.
      const direct = URL.canParse(url) ? new URL(url).searchParams.get("url") : null;
      if (direct && /^https?:\/\//.test(direct)) url = direct;
    }
    const date = new Date(item.pubDate);
    const image = picture(item, source);
    return [
      {
        id: createHash("sha1").update(url).digest("hex").slice(0, 12),
        title,
        summary: summary.slice(0, 280),
        url,
        source: publisher,
        category: newsCategory(`${title} ${summary}`),
        area,
        ...(image && { image }),
        publishedAt: Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString(),
      },
    ];
  });
}

const FRESH = 20 * 60_000;
const cache = new Map<string, { at: number; items: NewsItem[] }>();

/** One feed, remembered for a while. If it fails, what it said last time; null if it never answered. */
async function load({ url, source }: Feed): Promise<NewsItem[] | null> {
  const kept = cache.get(url);
  if (kept && Date.now() - kept.at < FRESH) return kept.items;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { "User-Agent": "Mozilla/5.0 (compatible; NewsReader/1.0)" } });
    if (!res.ok) throw new Error(`${source} responded ${res.status}`);
    const items = parseFeed(await res.text(), source).slice(0, 30);
    // Places come from requests, so the memory is kept to a size.
    if (cache.size >= 300) cache.delete(cache.keys().next().value!);
    cache.set(url, { at: Date.now(), items });
    return items;
  } catch (err) {
    logger.warn({ message: String(err), source }, "news feed failed");
    return kept?.items ?? null;
  }
}

/** Newest first, no older than "days", and only those the test accepts. */
const choose = (items: NewsItem[], area: NewsArea, days: number, accept: (text: string) => boolean): NewsItem[] => {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  return items
    .filter((n) => n.publishedAt >= since && accept(`${n.title} ${n.summary}`))
    .map((n) => ({ ...n, area }))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
};

/** Stories about the farmer's district first, then the state, then the country. */
export async function newsFor(state: string, district: string): Promise<NewsItem[] | null> {
  const names = district ? districtSpellings(district) : [];
  const tiers: { area: NewsArea; days: number; limit: number; feeds: Feed[]; accept: (text: string) => boolean }[] = [
    {
      area: "district",
      days: 90,
      limit: 15,
      feeds: names.length ? [search(`${names[0]} farmers`), search(`${names[0]} agriculture`), search(`${names[0]} crop`)] : [],
      accept: (text) => mentions(text, names) && aboutFarming(text),
    },
    {
      area: "state",
      days: 30,
      limit: 18,
      feeds: state ? [search(`${state} farmers`), search(`${state} agriculture crop`)] : [],
      accept: (text) => mentions(text, [state]) && aboutFarming(text),
    },
    { area: "india", days: 30, limit: 30, feeds: [search("India farmers agriculture"), ...NATIONAL], accept: () => true },
  ];

  const loaded = await Promise.all(tiers.map((tier) => Promise.all(tier.feeds.map(load))));
  if (loaded.flat().every((items) => items === null)) return null;

  const seen = new Set<string>();
  const unseen = (n: NewsItem) => {
    const key = n.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    return !seen.has(key) && Boolean(seen.add(key));
  };
  return tiers.flatMap((tier, i) =>
    choose(loaded[i]!.flatMap((items) => items ?? []), tier.area, tier.days, tier.accept)
      .filter(unseen)
      .slice(0, tier.limit),
  );
}

/** A place name from the request: letters and a little punctuation, nothing that could steer a search. */
const placeName = (value: unknown) => {
  const name = typeof value === "string" ? value.trim() : "";
  return name.length <= 40 && /^[\p{L}\p{M} .'()-]*$/u.test(name) ? name : "";
};

export const newsRouter = Router().get("/news", rateLimit(60), async (req, res) => {
  const items = await newsFor(canonicalState(placeName(req.query.state)), placeName(req.query.district));
  if (!items) return void res.status(502).json({ error: "news_unavailable" });
  res.json(items);
});
