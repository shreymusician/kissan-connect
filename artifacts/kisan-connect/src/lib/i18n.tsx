import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LANGUAGES, type Language } from "@workspace/api-zod";
import en from "../locales/en.json";
import hi from "../locales/hi.json";
import kn from "../locales/kn.json";
import { load, save } from "./storage";

export const LANGUAGE_LABELS: Record<Language, string> = { en: "English", hi: "हिन्दी", kn: "ಕನ್ನಡ" };

export type Key = keyof typeof en;
// The type makes the build fail if a language is missing a string.
const DICTIONARIES: Record<Language, Record<Key, string>> = { en, hi, kn };

function initialLanguage(): Language {
  const wanted = load<string>("kc-language", "") || navigator.language.slice(0, 2);
  return LANGUAGES.find((l) => l === wanted) ?? "en";
}

const Context = createContext<{ lang: Language; setLang: (l: Language) => void; t: (key: Key) => string } | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(initialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    save("kc-language", next);
    setLangState(next);
  }, []);

  const value = useMemo(() => ({ lang, setLang, t: (key: Key) => DICTIONARIES[lang][key] }), [lang, setLang]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useI18n() {
  const value = useContext(Context);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}

/** "2 hours ago" or "yesterday" for the last week, and the date for anything older. */
export const timeAgo = (iso: string, lang: Language) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (!(minutes < 7 * 24 * 60)) return formatDate(iso, lang);
  const say = new Intl.RelativeTimeFormat(`${lang}-IN`, { numeric: "auto" });
  if (minutes < 60) return say.format(-Math.max(minutes, 0), "minute");
  if (minutes < 24 * 60) return say.format(-Math.round(minutes / 60), "hour");
  return say.format(-Math.round(minutes / (24 * 60)), "day");
};

export const formatDate = (iso: string, lang: Language) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) || date.getTime() === 0
    ? ""
    : new Intl.DateTimeFormat(`${lang}-IN`, { day: "numeric", month: "short" }).format(date);
};
