import type { RequestHandler } from "express";

/** Small in-memory limiter, enough for a single self-hosted server. */
export function rateLimit(max: number, windowMs = 60_000): RequestHandler {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    const key = req.ip ?? "unknown";
    let entry = hits.get(key);
    if (!entry || entry.reset < now) hits.set(key, (entry = { count: 0, reset: now + windowMs }));
    if (++entry.count > max) {
      res.status(429).json({ error: "rate_limited" });
      return;
    }
    next();
  };
}
