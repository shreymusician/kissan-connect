import type { NewsItem } from "@workspace/api-zod";
import { formatDate, useI18n } from "../lib/i18n";

export function NewsCard({ item, tr }: { item: NewsItem; tr: (s: string) => string }) {
  const { t, lang } = useI18n();
  return (
    <a href={item.url} target="_blank" rel="noopener noreferrer" className="card block transition hover:border-leaf-500">
      <p className="mb-2 text-xs font-semibold text-leaf-700">{t(`news.${item.category}`)}</p>
      <h3 className="font-semibold leading-snug">{tr(item.title)}</h3>
      {item.summary && <p className="mt-2 line-clamp-3 text-sm text-stone-600">{tr(item.summary)}</p>}
      <p className="mt-3 text-xs text-stone-500">
        {item.source} · {formatDate(item.publishedAt, lang)}
      </p>
    </a>
  );
}
