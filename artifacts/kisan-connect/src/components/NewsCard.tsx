import type { NewsCategory, NewsItem } from "@workspace/api-zod";
import { CloudRain, Cpu, Droplets, IndianRupee, Landmark, Sprout, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { timeAgo, useI18n } from "../lib/i18n";

const LOOK: Record<NewsCategory, [LucideIcon, string]> = {
  water: [Droplets, "bg-sky-900 text-sky-100"],
  weather: [CloudRain, "bg-slate-700 text-slate-100"],
  market: [IndianRupee, "bg-sun text-leaf-900"],
  technology: [Cpu, "bg-indigo-900 text-indigo-100"],
  policy: [Landmark, "bg-orange-900 text-orange-100"],
  crop: [Sprout, "bg-leaf-700 text-leaf-50"],
};

/** The article's picture. Where there is none, or it will not load, the story's subject in its colour. */
function Picture({ item, className, first = false }: { item: NewsItem; className: string; first?: boolean }) {
  const [broken, setBroken] = useState(false);
  const [Icon, tone] = LOOK[item.category];
  return item.image && !broken ? (
    <img src={item.image} alt="" loading={first ? "eager" : "lazy"} referrerPolicy="no-referrer" onError={() => setBroken(true)} className={`bg-stone-200 object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`grid place-items-center ${tone} ${className}`}>
      <Icon className="size-9" />
    </span>
  );
}

/**
 * "lead": a large picture with the headline on it. "tile": picture above headline.
 * "row": a small picture beside the headline, for long lists.
 */
export function NewsCard({ item, tr, shape = "tile" }: { item: NewsItem; tr: (s: string) => string; shape?: "lead" | "tile" | "row" }) {
  const { t, lang } = useI18n();
  const meta = (light = false) => (
    <span className={`flex flex-wrap items-baseline gap-x-3 text-xs ${light ? "text-white/85" : "text-stone-500"}`}>
      <strong className={`font-bold ${light ? "text-white" : "text-stone-700"}`}>{item.source}</strong>
      <time dateTime={item.publishedAt}>{timeAgo(item.publishedAt, lang)}</time>
    </span>
  );
  const tag = <span className="self-start rounded-tag bg-white px-2 py-0.5 text-xs font-bold text-leaf-900">{t(`news.${item.category}`)}</span>;
  const link = { href: item.url, target: "_blank", rel: "noopener noreferrer" };

  if (shape === "lead") {
    return (
      <a {...link} className="relative block aspect-[4/3] overflow-hidden rounded-panel transition active:scale-[0.99] sm:aspect-[16/9] lg:aspect-[21/9]">
        <Picture item={item} first className="absolute inset-0 size-full" />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        <span className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-4 text-white md:p-6">
          {tag}
          <h3 className="line-clamp-4 text-balance font-display text-2xl font-bold leading-tight md:text-3xl">{tr(item.title)}</h3>
          {meta(true)}
        </span>
      </a>
    );
  }

  if (shape === "row") {
    return (
      <a {...link} className="flex gap-3 bg-white p-3 transition active:bg-leaf-50 lg:hover:bg-leaf-50">
        <Picture item={item} className="size-24 shrink-0 rounded-tag sm:h-24 sm:w-36" />
        <span className="flex min-w-0 flex-col justify-between gap-1">
          <h3 className="line-clamp-3 text-[15px] font-semibold leading-snug">{tr(item.title)}</h3>
          {meta()}
        </span>
      </a>
    );
  }

  return (
    <a {...link} className="flex h-full flex-col overflow-hidden rounded-panel border border-stone-300/70 bg-white transition active:scale-[0.98] lg:hover:-translate-y-0.5">
      <span className="relative block">
        <Picture item={item} className="aspect-[16/9] w-full" />
        <span className="absolute bottom-2 left-2 flex">{tag}</span>
      </span>
      <span className="flex flex-1 flex-col gap-2 p-3.5">
        <h3 className="line-clamp-3 font-semibold leading-snug">{tr(item.title)}</h3>
        {item.summary && <p className="line-clamp-2 text-sm text-stone-600">{tr(item.summary)}</p>}
        <span className="mt-auto pt-1">{meta()}</span>
      </span>
    </a>
  );
}
