import { useNearbyPrices, useNews, useSchemes } from "@workspace/api-client-react";
import type { NearbyPrice, User } from "@workspace/api-zod";
import { Bot, ExternalLink, UserRound, Wheat } from "lucide-react";
import { Link } from "wouter";
import { MyCropsMap } from "../components/MyCropsMap";
import { NewsCard } from "../components/NewsCard";
import { WeatherCard } from "../components/WeatherCard";
import { farmTips, useForecast } from "../hooks/useForecast";
import { useNewsPlace } from "../hooks/useNewsPlace";
import { useTranslate } from "../hooks/useTranslate";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";

const NONE: NearbyPrice[] = [];

export function Dashboard({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const weather = useForecast(user.district, user.state);
  // For each followed crop, the nearest mandi to where the farmer is. About a kilometre is exact enough.
  const prices = useNearbyPrices({ only: user.crops.join("|"), state: user.state, district: user.district, lat: weather.place?.lat.toFixed(2), lon: weather.place?.lon.toFixed(2) });
  const schemes = useSchemes();
  const news = useNews(useNewsPlace(user, weather.place));

  const mine = prices.data?.items ?? NONE;
  const saved = schemes.data?.filter((s) => user.savedSchemes.includes(s.id)) ?? [];
  const latest = news.data?.slice(0, 3) ?? [];
  const tr = useTranslate(latest.flatMap((n) => [n.title, n.summary]));

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-panel bg-field p-6 text-white sm:p-8">
        <Wheat aria-hidden strokeWidth={1.25} className="absolute -bottom-4 right-2 size-28 opacity-25 sm:size-36" />
        <h1 className="font-display relative text-balance text-3xl font-extrabold sm:text-4xl">{t("dash.greeting")}, {user.name.split(" ")[0]}!</h1>
        <p className="relative mt-1 text-leaf-100">{t("dash.subtitle")}</p>
        <Link href="/app/assistant" className="btn btn-sun relative mt-4"><Bot className="size-4" /> {t("home.askCta")}</Link>
      </section>

      {(!user.district || user.hasFarm === null || (user.hasFarm && !user.crops.length)) && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-sun bg-sun/10">
          <p className="flex min-w-0 items-center gap-3"><UserRound aria-hidden className="size-5 shrink-0 text-leaf-700" /> {t("dash.setup")}</p>
          <Link href="/app/profile" className="btn">{t("dash.setupCta")}</Link>
        </div>
      )}

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">{t("dash.myCrops")}</h2>
          <Link href="/app/prices" className="shrink-0 text-sm font-semibold text-leaf-700">{t("home.viewAll")}</Link>
        </div>
        {prices.data?.source === "sample" && mine.length > 0 && <p className="mb-3 rounded-tag bg-sun/20 px-4 py-2 text-xs">{t("prices.sample")}</p>}
        {mine.length ? (
          <MyCropsMap items={mine} from={prices.data?.from ?? null} device={weather.place ? [weather.place.lat, weather.place.lon] : null} />
        ) : (
          <p className="card text-sm text-stone-500">{t(!user.crops.length ? "dash.noCrops" : prices.isError ? "common.error" : "common.loading")}</p>
        )}
      </section>

      <WeatherCard weather={weather} />

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="min-w-0">
          <h2 className="font-display mb-3 text-2xl font-bold">{t("dash.advice")}</h2>
          {weather.data ? (
            <ul className="swipe lg:mx-0 lg:flex-col lg:px-0">
              {farmTips(weather.data.forecast).map((tip) => (
                <li key={tip.key} className="card flex w-[82%] gap-3 text-sm only:w-full lg:w-full"><tip.Icon aria-hidden className="size-6 shrink-0 text-leaf-700" />{t(tip.key)}</li>
              ))}
            </ul>
          ) : (
            <p className="card text-sm text-stone-500">{t(weather.isError ? "common.error" : "common.loading")}</p>
          )}
        </section>
        <section className="min-w-0">
          <h2 className="font-display mb-3 text-2xl font-bold">{t("dash.saved")}</h2>
          {saved.length ? (
            <ul className="card divide-y divide-black/5 py-1">
              {saved.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-between gap-3 py-2 text-[15px] font-medium">{s.name[lang]} <ExternalLink className="size-4 shrink-0 text-leaf-600" /></a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card text-sm text-stone-500">{t("dash.noSaved")} <Link href="/app/schemes" className="font-semibold text-leaf-700">{t("home.viewAll")}</Link></p>
          )}
        </section>
      </div>

      {latest.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold">{t("home.latestNews")}</h2>
            <Link href="/app/news" className="shrink-0 text-sm font-semibold text-leaf-700">{t("home.viewAll")}</Link>
          </div>
          <div className="swipe md:mx-0 md:grid md:grid-cols-3 md:px-0">{latest.map((item) => <div key={item.id} className="w-[82%] md:w-auto"><NewsCard item={item} tr={tr} /></div>)}</div>
        </section>
      )}
    </div>
  );
}
