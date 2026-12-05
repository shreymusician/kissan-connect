import { useNews } from "@workspace/api-client-react";
import { NEWS_CATEGORIES, type NewsCategory, type NewsItem, type User } from "@workspace/api-zod";
import { MapPin } from "lucide-react";
import { useState } from "react";
import { NewsCard } from "../components/NewsCard";
import { Chips, Failed, Loading, PageTitle } from "../components/ui";
import { useDevicePosition } from "../hooks/useForecast";
import { useNewsPlace } from "../hooks/useNewsPlace";
import { useTranslate } from "../hooks/useTranslate";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";

const STEP = 8;

export function AgriNews({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const here = useNewsPlace(user, useDevicePosition().place);
  const { data, isError, refetch } = useNews(here);
  const [category, setCategory] = useState<NewsCategory | "">("");
  const [count, setCount] = useState(STEP);

  const matching = (data ?? []).filter((n) => !category || n.category === category);
  const district = matching.filter((n) => n.area === "district");
  const state = matching.filter((n) => n.area === "state");
  const country = matching.filter((n) => n.area === "india");
  // The large story is the newest one near the farmer that has a picture.
  const near = district.length ? district : state;
  const lead = near.find((n) => n.image) ?? near[0];
  const rest = (list: NewsItem[]) => list.filter((n) => n !== lead);
  const shownCountry = country.slice(0, count);
  const tr = useTranslate([...district, ...state, ...shownCountry].flatMap((n) => [n.title, n.summary]));

  const heading = (title: string, place?: string) => (
    <h2 className="mb-3 flex flex-wrap items-baseline gap-x-2 font-display text-2xl font-bold">
      {title}
      {place && <span className="text-leaf-700">{localName(place, lang)}</span>}
    </h2>
  );
  const rows = (list: NewsItem[]) => (
    <div className="grid gap-px overflow-hidden rounded-panel border border-stone-300/70 bg-stone-200 lg:grid-cols-2">
      {list.map((n) => <NewsCard key={n.id} item={n} tr={tr} shape="row" />)}
    </div>
  );

  return (
    <>
      <PageTitle title={t("news.title")} />
      {(here.district || here.state) && (
        <p className="-mt-2 mb-4 flex items-start gap-2 rounded-panel bg-leaf-100 px-3 py-2.5 text-sm text-leaf-900">
          <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="block">{[here.district, here.state].filter(Boolean).map((part) => localName(part, lang)).join(", ")}</strong>
            {t(here.fromDevice ? "news.fromDevice" : "news.fromProfile")}
          </span>
        </p>
      )}
      <Chips value={category} onChange={setCategory} options={[{ value: "" as const, label: t("common.all") }, ...NEWS_CATEGORIES.map((c) => ({ value: c, label: t(`news.${c}`) }))]} />

      <div className="mt-5 space-y-8">
        {isError ? (
          <Failed retry={() => refetch()} message={t("news.unavailable")} />
        ) : !data ? (
          <Loading />
        ) : !matching.length ? (
          <p className="py-8 text-center text-stone-500">{t("news.none")}</p>
        ) : (
          <>
            {here.district && (
              <section>
                {heading(t("news.nearYou"), here.district)}
                {district.length ? (
                  <div className="space-y-3">
                    {lead && <NewsCard key={lead.id} item={lead} tr={tr} shape="lead" />}
                    {rest(district).length > 0 && rows(rest(district))}
                  </div>
                ) : (
                  <p className="card text-sm text-stone-600">{t("news.noLocal")}</p>
                )}
              </section>
            )}
            {state.length > 0 && (
              <section>
                {heading(t("news.across"), here.state)}
                {!district.length && lead && <div className="mb-3"><NewsCard key={lead.id} item={lead} tr={tr} shape="lead" /></div>}
                <div className="swipe items-stretch md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:px-0 lg:grid-cols-3">
                  {rest(state).map((n) => <div key={n.id} className="w-[78%] snap-start sm:w-[47%] md:w-auto"><NewsCard item={n} tr={tr} /></div>)}
                </div>
              </section>
            )}
            {country.length > 0 && (
              <section>
                {heading(t("news.country"))}
                {rows(shownCountry)}
                {country.length > count && (
                  <button className="btn btn-soft mt-3 w-full" onClick={() => setCount(count + STEP)}>
                    {t("prices.more")}
                  </button>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
