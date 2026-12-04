import { useQuery } from "@tanstack/react-query";
import { useI18n } from "../lib/i18n";
import { translateAll } from "../lib/translate";

/**
 * Translates content that arrives from the server (news, posts, crop names).
 * Returns a lookup that falls back to the original text.
 */
export function useTranslate(texts: string[]) {
  const { lang } = useI18n();
  const unique = [...new Set(texts.filter(Boolean))].sort();
  const { data } = useQuery({
    queryKey: ["translate", lang, unique],
    enabled: lang !== "en" && unique.length > 0,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const result = await translateAll(lang, unique);
      return new Map(unique.map((t, i) => [t, result.texts[i]!]));
    },
  });
  return (text: string) => (lang === "en" ? text : (data?.get(text) ?? text));
}
