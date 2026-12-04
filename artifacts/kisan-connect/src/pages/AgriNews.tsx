import { useNews } from "@workspace/api-client-react";
import { NEWS_CATEGORIES, type NewsCategory } from "@workspace/api-zod";
import { useState } from "react";
import { NewsCard } from "../components/NewsCard";
import { Chips, Failed, Loading, PageTitle } from "../components/ui";
import { useTranslate } from "../hooks/useTranslate";
import { useI18n } from "../lib/i18n";

export function AgriNews() {
  const { t } = useI18n();
  const { data, isError, refetch } = useNews();
  const [category, setCategory] = useState<NewsCategory | "">("");
  const shown = (data ?? []).filter((n) => !category || n.category === category).slice(0, 30);
  const tr = useTranslate(shown.flatMap((n) => [n.title, n.summary]));

  return (
    <>
      <PageTitle title={t("news.title")} />
      <Chips value={category} onChange={setCategory} options={[{ value: "" as const, label: t("common.all") }, ...NEWS_CATEGORIES.map((c) => ({ value: c, label: t(`news.${c}`) }))]} />
      <div className="mt-4">
        {isError ? (
          <Failed retry={() => refetch()} message={t("news.unavailable")} />
        ) : !data ? (
          <Loading />
        ) : !shown.length ? (
          <p className="py-8 text-center text-stone-500">{t("news.none")}</p>
        ) : (
          <div className="swipe grid grid-flow-col grid-rows-2 auto-cols-[84%] sm:auto-cols-[47%] md:mx-0 md:grid-flow-row md:grid-cols-2 md:grid-rows-none md:auto-cols-auto md:gap-4 md:px-0 lg:grid-cols-3">
            {shown.map((n) => <div key={n.id} className="snap-start"><NewsCard item={n} tr={tr} /></div>)}
          </div>
        )}
      </div>
    </>
  );
}
