import { createHash } from "node:crypto";
import { Router } from "express";
import { XMLParser } from "fast-xml-parser";
import type { NewsCategory, NewsItem } from "@workspace/api-zod";
import { logger } from "../lib/logger";

const FEEDS = [
  {
    source: "Google News",
    url: "https://news.google.com/rss/search?q=agriculture+farmers+India+when:7d&hl=en-IN&gl=IN&ceid=IN:en",
  },
  { source: "The Hindu", url: "https://www.thehindu.com/sci-tech/agriculture/feeder/default.rss" },
];

const CATEGORY_WORDS: [NewsCategory, RegExp][] = [
  ["water", /irrigat|reservoir|dam\b|groundwater|canal|water/i],
  ["weather", /monsoon|rain|weather|cyclone|drought|flood|heatwave|imd\b|frost/i],
  ["market", /price|mandi|market|export|import|msp\b|procure|trade/i],
  ["technology", /tech|drone|\bai\b|digital|app\b|satellite|startup|research/i],
  ["policy", /scheme|policy|government|govt|minist|budget|subsidy|bill\b|court|parliament|protest/i],
];

export const newsCategory = (text: string): NewsCategory =>
  CATEGORY_WORDS.find(([, words]) => words.test(text))?.[0] ?? "crop";

const strip = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

export function parseFeed(xml: string, source: string): NewsItem[] {
  const doc = new XMLParser({ ignoreAttributes: true, htmlEntities: true }).parse(xml);
  const raw = doc?.rss?.channel?.item ?? [];
  return (Array.isArray(raw) ? raw : [raw]).flatMap((item): NewsItem[] => {
    const url = String(item.link ?? "").trim();
    let title = strip(String(item.title ?? ""));
    if (!title || !/^https?:\/\//.test(url)) return [];
    // Google News appends " - Publisher" to titles and repeats the title in the description.
    let publisher = source;
    let summary = strip(String(item.description ?? ""));
    if (source === "Google News") {
      const cut = title.lastIndexOf(" - ");
      if (cut > 0) [title, publisher] = [title.slice(0, cut), title.slice(cut + 3)];
      summary = "";
    }
    const date = new Date(item.pubDate);
    return [
      {
        id: createHash("sha1").update(url).digest("hex").slice(0, 12),
        title,
        summary: summary.slice(0, 280),
        url,
        source: publisher,
        category: newsCategory(`${title} ${summary}`),
        publishedAt: Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString(),
      },
    ];
  });
}

let cache: { at: number; items: NewsItem[] } | null = null;

async function load(): Promise<NewsItem[] | null> {
  if (cache && Date.now() - cache.at < 20 * 60_000) return cache.items;
  const results = await Promise.allSettled(
    FEEDS.map(async ({ url, source }) => {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(12_000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; NewsReader/1.0)" },
      });
      if (!res.ok) throw new Error(`${source} responded ${res.status}`);
      return parseFeed(await res.text(), source).slice(0, 30);
    }),
  );
  for (const r of results) if (r.status === "rejected") logger.warn({ message: String(r.reason) }, "news feed failed");
  const seen = new Set<string>();
  const items = results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((n) => !seen.has(n.title.toLowerCase()) && seen.add(n.title.toLowerCase()))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  if (!items.length) return cache?.items ?? null;
  cache = { at: Date.now(), items };
  return items;
}

export const newsRouter = Router().get("/news", async (_req, res) => {
  const items = await load();
  if (!items) return void res.status(502).json({ error: "news_unavailable" });
  res.json(items);
});
