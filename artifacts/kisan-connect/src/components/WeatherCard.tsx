import { Cloud, CloudFog, CloudLightning, CloudRain, Droplets, MapPin, Snowflake, Sun, Umbrella, Wind } from "lucide-react";
import type { useForecast } from "../hooks/useForecast";
import { useI18n, type Key } from "../lib/i18n";
import { Failed, Loading } from "./ui";

type Sky = "clear" | "partly" | "cloudy" | "fog" | "storm" | "snow" | "rain";

function condition(code: number): [Sky, Key] {
  if (code === 0) return ["clear", "weather.clear"];
  if (code <= 2) return ["partly", "weather.cloudy"];
  if (code <= 3) return ["cloudy", "weather.cloudy"];
  if (code <= 48) return ["fog", "weather.fog"];
  if (code >= 95) return ["storm", "weather.storm"];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ["snow", "weather.snow"];
  return ["rain", "weather.rainy"];
}

/** Solid, coloured weather pictures: a yellow sun and white clouds. */
function SkyIcon({ sky, label, className }: { sky: Sky; label: string; className: string }) {
  const sun = "fill-amber-300 text-amber-300";
  const cloud = "fill-white text-white";
  return (
    <span role="img" aria-label={label} className={`relative inline-block shrink-0 ${className}`}>
      {sky === "clear" && <Sun className={`size-full ${sun}`} />}
      {sky === "partly" && (
        <>
          <Sun className={`absolute right-0 top-0 size-[70%] ${sun}`} />
          <Cloud className={`absolute bottom-0 left-0 size-[82%] ${cloud}`} />
        </>
      )}
      {sky === "cloudy" && (
        <>
          <Cloud className="absolute right-0 top-0 size-[65%] fill-sky-200 text-sky-200" />
          <Cloud className={`absolute bottom-0 left-0 size-[85%] ${cloud}`} />
        </>
      )}
      {sky === "fog" && <CloudFog className="size-full fill-white/70 text-white" />}
      {sky === "storm" && <CloudLightning className="size-full fill-white/80 text-amber-300" />}
      {sky === "snow" && <Snowflake className="size-full text-white" />}
      {sky === "rain" && <CloudRain className="size-full fill-white/80 text-white" />}
    </span>
  );
}

/** Soft clouds drifting behind the forecast. */
function CloudBackdrop() {
  return (
    <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMaxYMin slice" className="pointer-events-none absolute inset-x-0 top-0 h-52 w-full fill-white">
      <path opacity="0.14" d="M262 86a26 26 0 0 1 4-52 38 38 0 0 1 72-8 30 30 0 0 1 20 60z" />
      <path opacity="0.1" d="M24 150a20 20 0 0 1 4-40 30 30 0 0 1 56-5 23 23 0 0 1 14 45z" />
      <path opacity="0.08" d="M150 52a15 15 0 0 1 3-30 22 22 0 0 1 42-4 17 17 0 0 1 11 34z" />
    </svg>
  );
}

export function WeatherCard({ weather }: { weather: ReturnType<typeof useForecast> }) {
  const { t, lang } = useI18n();
  const { data, isError, retry } = weather;
  if (isError) return <Failed retry={retry} />;
  if (!data) return <div className="card"><Loading /></div>;

  const { current, daily } = data.forecast;
  const [sky, label] = condition(current.weather_code);
  const weekday = new Intl.DateTimeFormat(`${lang}-IN`, { weekday: "short", timeZone: "UTC" });

  return (
    <section className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-sky-500 to-sky-700 p-5 text-white shadow-lg">
      <CloudBackdrop />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold">{t("weather.title")}</h2>
          {data.name && (
            <p className="mt-0.5 flex items-start gap-1.5 text-sm font-semibold">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" /> {data.name}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <SkyIcon sky={sky} label={t(label)} className="size-14" />
          <div>
            <p className="text-4xl font-bold tabular-nums">{Math.round(current.temperature_2m)}°C</p>
            <p className="text-sm">{t(label)}</p>
          </div>
        </div>
        <div className="text-sm text-sky-100">
          <p className="flex items-center gap-1.5"><Droplets className="size-4" /> {t("weather.humidity")} {current.relative_humidity_2m}%</p>
          <p className="flex items-center gap-1.5"><Wind className="size-4" /> {t("weather.wind")} {Math.round(current.wind_speed_10m)} km/h</p>
        </div>
      </div>
      <div className="no-bar relative mt-4 flex snap-x gap-2 overflow-x-auto">
        {daily.time.map((day, i) => {
          const [daySky, dayLabel] = condition(daily.weather_code[i]!);
          return (
          <div key={day} className="min-w-[4.6rem] flex-1 snap-start rounded-2xl bg-white/15 px-1.5 py-2.5 text-center text-sm backdrop-blur">
            <p className="font-medium">{weekday.format(new Date(day))}</p>
            <p className="my-1.5 grid place-items-center" title={t(dayLabel)}><SkyIcon sky={daySky} label={t(dayLabel)} className="size-8" /></p>
            <p className="whitespace-nowrap tabular-nums">{Math.round(daily.temperature_2m_max[i]!)}° / {Math.round(daily.temperature_2m_min[i]!)}°</p>
            <p className="mt-1 flex items-center justify-center gap-1 text-xs text-sky-100" title={t("weather.humidity")}><Droplets aria-label={t("weather.humidity")} className="size-3.5" /> {Math.round(daily.relative_humidity_2m_mean[i]!)}%</p>
            <p className="flex items-center justify-center gap-1 text-xs text-sky-100" title={t("weather.rain")}><Umbrella aria-label={t("weather.rain")} className="size-3.5" /> {daily.precipitation_probability_max[i] ?? 0}%</p>
          </div>
          );
        })}
      </div>
    </section>
  );
}
