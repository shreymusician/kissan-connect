import { canonicalState } from "@workspace/api-zod";
import type { Point } from "../data/market-places";

/** District towns outside the built-in list are looked up once and remembered. */
const known = new Map<string, Point | null>();
const AT_ONCE = 6;
/** The most new districts looked up for one request; the rest follow on later ones. */
const MOST = 60;

const keyOf = (state: string, district: string) => `${state}|${district}`.toLowerCase();

async function lookUp(state: string, district: string) {
  const params = new URLSearchParams({ name: district.replace(/\(.*?\)/g, " ").trim(), countryCode: "IN", count: "10" });
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return;
    const hits = ((await res.json()) as { results?: { latitude: number; longitude: number; admin1?: string }[] }).results ?? [];
    // Many places share a name, so it has to be in the right state.
    const hit = hits.find((h) => canonicalState(h.admin1 ?? "") === state);
    known.set(keyOf(state, district), hit ? [hit.latitude, hit.longitude] : null);
  } catch {
    // Not remembered, so it is tried again another time.
  }
}

export async function districtPoints(wanted: { state: string; district: string }[]): Promise<(state: string, district: string) => Point | null> {
  const missing = new Map(wanted.filter((w) => w.district && !known.has(keyOf(w.state, w.district))).map((w) => [keyOf(w.state, w.district), w]));
  const queue = [...missing.values()].slice(0, MOST);
  for (let i = 0; i < queue.length; i += AT_ONCE) await Promise.all(queue.slice(i, i + AT_ONCE).map((w) => lookUp(w.state, w.district)));
  return (state, district) => known.get(keyOf(state, district)) ?? null;
}
