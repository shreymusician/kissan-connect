import { translateTexts } from "@workspace/api-client-react";
import type { Language } from "@workspace/api-zod";
import { load, save } from "./storage";

const BATCH = 30;
const MAX_ENTRIES = 1500;

/** Translates strings through the server, remembering results per language. */
export async function translateAll(lang: Language, texts: string[]) {
  const key = `kc-translations-${lang}`;
  const cache = new Map(load<[string, string][]>(key, []));
  const missing = [...new Set(texts.filter((t) => t.trim() && !cache.has(t)))];
  let complete = true;
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH);
    try {
      const res = await translateTexts(lang, batch);
      if (!res.translated) {
        complete = false;
        break;
      }
      batch.forEach((source, j) => cache.set(source, res.translations[j]!));
    } catch {
      complete = false;
      break;
    }
  }
  const result = texts.map((t) => cache.get(t) ?? t);
  if (missing.length) save(key, [...cache].slice(-MAX_ENTRIES));
  return { texts: result, complete };
}
