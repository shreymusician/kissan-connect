import { useNews, usePrices, useSchemes } from "@workspace/api-client-react";
import type { User } from "@workspace/api-zod";
import { motion } from "framer-motion";
import { Bot, ExternalLink } from "lucide-react";
import { Link } from "wouter";
import { NewsCard } from "../components/NewsCard";
import { WeatherCard } from "../components/WeatherCard";
import { farmTips, useForecast } from "../hooks/useForecast";
import { useTranslate } from "../hooks/useTranslate";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";

const TREND = { rising: "📈", falling: "📉", stable: "➡️" };

export function Dashboard({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const weather = useForecast(user.district, user.state);
  const prices = usePrices({});
  const schemes = useSchemes();
  const news = useNews();

  // One row per followed crop, preferring markets in the farmer's own state.
  const mine = user.crops.flatMap((crop) => {
    const rows = prices.data?.items.filter((p) => p.crop === crop) ?? [];
    return rows.find((p) => p.state === user.state) ?? rows[0] ?? [];
  });
  const saved = schemes.data?.filter((s) => user.savedSchemes.includes(s.id)) ?? [];
  const latest = news.data?.slice(0, 3) ?? [];
  const tr = useTranslate(latest.flatMap((n) => [n.title, n.summary]));

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-field via-leaf-700 to-leaf-500 p-6 text-white sm:p-8">
        <span aria-hidden className="absolute -bottom-4 right-2 text-7xl opacity-25 sm:text-8xl">🌾</span>
        <h1 className="font-display relative text-balance text-3xl font-extrabold sm:text-4xl">{t("dash.greeting")}, {user.name.split(" ")[0]}! 👋</h1>
        <p className="relative mt-1 text-leaf-100">{t("dash.subtitle")}</p>
        <Link href="/app/assistant" className="btn btn-sun relative mt-4"><Bot className="size-4" /> {t("home.askCta")}</Link>
      </section>

      {(!user.district || user.hasFarm === null || (user.hasFarm && !user.crops.length)) && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-sun bg-sun/10">
          <p>🧑‍🌾 {t("dash.setup")}</p>
          <Link href="/app/profile" className="btn">{t("dash.setupCta")}</Link>
        </div>
      )}

      <WeatherCard weather={weather} district={user.district} />

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">{t("dash.myCrops")}</h2>
          <Link href="/app/prices" className="shrink-0 text-sm font-semibold text-leaf-700">{t("home.viewAll")}</Link>
        </div>
        {prices.data?.source === "sample" && mine.length > 0 && <p className="mb-3 rounded-2xl bg-sun/20 px-4 py-2 text-xs">{t("prices.sample")}</p>}
        {mine.length ? (
          <ul className="swipe">
            {mine.map((p, i) => (
              <motion.li key={p.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="card flex w-[11.5rem] flex-col">
                <strong className="truncate text-lg">{localName(p.crop, lang)}</strong>
                <span className="truncate text-xs text-stone-500">{p.market}, {localName(p.state, lang)}</span>
                <span className="font-display mt-5 text-3xl font-extrabold text-leaf-900">₹{p.modalPrice.toLocaleString("en-IN")}</span>
                <span className="mt-1 text-xs text-stone-500">{p.trend ? `${TREND[p.trend]} ${t(`prices.${p.trend}`)}` : p.date}</span>
              </motion.li>
            ))}
          </ul>
        ) : (
          <p className="card text-sm text-stone-500">{t(prices.isPending ? "common.loading" : "dash.noCrops")}</p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="min-w-0">
          <h2 className="font-display mb-3 text-2xl font-bold">{t("dash.advice")}</h2>
          {weather.data ? (
            <ul className="swipe lg:mx-0 lg:flex-col lg:px-0">
              {farmTips(weather.data.forecast).map((tip) => (
                <li key={tip.key} className="card flex w-[82%] gap-3 text-sm only:w-full lg:w-full"><span className="text-3xl">{tip.icon}</span>{t(tip.key)}</li>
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
