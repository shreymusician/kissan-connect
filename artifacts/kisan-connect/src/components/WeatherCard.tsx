import { Droplets, Wind } from "lucide-react";
import type { useForecast } from "../hooks/useForecast";
import { useI18n, type Key } from "../lib/i18n";
import { Failed, Loading } from "./ui";

function condition(code: number): [string, Key] {
  if (code === 0) return ["☀️", "weather.clear"];
  if (code <= 3) return ["⛅", "weather.cloudy"];
  if (code <= 48) return ["🌫️", "weather.fog"];
  if (code >= 95) return ["⛈️", "weather.storm"];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ["❄️", "weather.snow"];
  return ["🌧️", "weather.rainy"];
}

const PLACE: Record<string, Key> = { district: "weather.district", device: "weather.yourLocation", default: "weather.default" };

export function WeatherCard({ weather, district }: { weather: ReturnType<typeof useForecast>; district: string }) {
  const { t, lang } = useI18n();
  const { data, isError, refetch } = weather;
  if (isError) return <Failed retry={() => refetch()} />;
  if (!data) return <div className="card"><Loading /></div>;

  const { current, daily } = data.forecast;
  const [icon, label] = condition(current.weather_code);
  const weekday = new Intl.DateTimeFormat(`${lang}-IN`, { weekday: "short", timeZone: "UTC" });

  return (
    <section className="rounded-[1.75rem] bg-gradient-to-b from-sky-500 to-sky-700 p-5 text-white shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold">{t("weather.title")}</h2>
          <p className="text-sm text-sky-100">
            {t(PLACE[data.source]!)}
            {data.source === "district" && ` · ${district}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-5xl">{icon}</span>
          <div>
            <p className="text-4xl font-bold">{Math.round(current.temperature_2m)}°C</p>
            <p className="text-sm">{t(label)}</p>
          </div>
        </div>
        <div className="text-sm text-sky-100">
          <p className="flex items-center gap-1.5"><Droplets className="size-4" /> {t("weather.humidity")} {current.relative_humidity_2m}%</p>
          <p className="flex items-center gap-1.5"><Wind className="size-4" /> {t("weather.wind")} {Math.round(current.wind_speed_10m)} km/h</p>
        </div>
      </div>
      <div className="no-bar mt-4 flex snap-x gap-2 overflow-x-auto">
        {daily.time.map((day, i) => (
          <div key={day} className="min-w-[4.6rem] flex-1 snap-start rounded-2xl bg-white/15 px-1.5 py-2.5 text-center text-sm backdrop-blur">
            <p className="font-medium">{weekday.format(new Date(day))}</p>
            <p className="text-2xl" title={t(condition(daily.weather_code[i]!)[1])}>{condition(daily.weather_code[i]!)[0]}</p>
            <p>{Math.round(daily.temperature_2m_max[i]!)}° / {Math.round(daily.temperature_2m_min[i]!)}°</p>
            <p className="text-xs text-sky-100" title={t("weather.humidity")}>💧 {Math.round(daily.relative_humidity_2m_mean[i]!)}%</p>
            <p className="text-xs text-sky-100" title={t("weather.rain")}>☔ {daily.precipitation_probability_max[i] ?? 0}%</p>
          </div>
        ))}
      </div>
    </section>
  );
}
