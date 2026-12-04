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
  const weather = useForecast(user.district);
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
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-leaf-900 via-leaf-700 to-leaf-500 p-6 text-white sm:p-8">
        <span aria-hidden className="absolute -bottom-4 right-2 text-7xl opacity-30 sm:text-8xl">🌾🚜</span>
        <h1 className="font-display relative text-3xl font-extrabold">{t("dash.greeting")}, {user.name.split(" ")[0]}! 👋</h1>
        <p className="relative mt-1 text-leaf-100">{t("dash.subtitle")}</p>
        <Link href="/app/assistant" className="btn btn-sun relative mt-4"><Bot className="size-4" /> {t("home.askCta")}</Link>
      </section>

      {(!user.district || !user.crops.length) && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-sun bg-sun/10">
          <p>🧑‍🌾 {t("dash.setup")}</p>
          <Link href="/app/profile" className="btn">{t("dash.setupCta")}</Link>
        </div>
      )}

      <WeatherCard weather={weather} district={user.district} />

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="font-display mb-3 text-lg font-bold">💰 {t("dash.myCrops")}</h2>
          {prices.data?.source === "sample" && mine.length > 0 && <p className="mb-3 rounded-lg bg-sun/20 px-3 py-1.5 text-xs">{t("prices.sample")}</p>}
          {mine.length ? (
            <ul className="divide-y divide-stone-100">
              {mine.map((p, i) => (
                <motion.li key={p.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <strong>{localName(p.crop, lang)}</strong>
                    <span className="block text-xs text-stone-500">{p.market} · {localName(p.state, lang)}</span>
                  </span>
                  <span className="text-right font-bold">
                    ₹{p.modalPrice.toLocaleString("en-IN")}
                    <span className="block text-xs font-normal text-stone-500">{p.trend ? `${TREND[p.trend]} ${t(`prices.${p.trend}`)}` : p.date}</span>
                  </span>
                </motion.li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">{t(prices.isPending ? "common.loading" : "dash.noCrops")}</p>
          )}
          <Link href="/app/prices" className="mt-3 inline-block text-sm font-semibold text-leaf-700">{t("home.viewAll")} →</Link>
        </section>

        <section className="card">
          <h2 className="font-display mb-3 text-lg font-bold">🌱 {t("dash.advice")}</h2>
          {weather.data ? (
            <ul className="space-y-2.5">
              {farmTips(weather.data.forecast).map((tip) => (
                <li key={tip.key} className="flex gap-3 rounded-xl bg-leaf-50 p-3 text-sm"><span className="text-2xl">{tip.icon}</span>{t(tip.key)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">{t(weather.isError ? "common.error" : "common.loading")}</p>
          )}
          <h2 className="font-display mb-2 mt-5 text-lg font-bold">🏛️ {t("dash.saved")}</h2>
          {saved.length ? (
            <ul className="space-y-1.5">
              {saved.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm font-medium text-leaf-700">{s.name[lang]} <ExternalLink className="size-3.5" /></a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">{t("dash.noSaved")} <Link href="/app/schemes" className="font-semibold text-leaf-700">{t("home.viewAll")} →</Link></p>
          )}
        </section>
      </div>

      {latest.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">📰 {t("home.latestNews")}</h2>
            <Link href="/app/news" className="text-sm font-semibold text-leaf-700">{t("home.viewAll")} →</Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">{latest.map((item) => <NewsCard key={item.id} item={item} tr={tr} />)}</div>
        </section>
      )}
    </div>
  );
}
