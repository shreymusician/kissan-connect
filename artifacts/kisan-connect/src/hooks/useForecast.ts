import { useQuery } from "@tanstack/react-query";
import { canonicalState } from "@workspace/api-zod";
import { useEffect, useState } from "react";
import type { Key } from "../lib/i18n";

export interface Forecast {
  current: { temperature_2m: number; relative_humidity_2m: number; wind_speed_10m: number; weather_code: number };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    relative_humidity_2m_mean: number[];
    precipitation_probability_max: (number | null)[];
    wind_speed_10m_max: number[];
  };
}

type Source = "district" | "device" | "default";
interface Place { lat: number; lon: number; source: Source }

const BENGALURU: Place = { lat: 12.97, lon: 77.59, source: "default" };

/** Postal district names the weather service knows under another name or town. */
const PLACE_NAMES: Record<string, string> = {
  bangalore: "Bengaluru",
  "bangalore rural": "Bengaluru",
  mysore: "Mysuru",
  mangalore: "Mangaluru",
  "dakshina kannada": "Mangaluru",
  "uttara kannada": "Karwar",
  kodagu: "Madikeri",
  belgaum: "Belagavi",
  bellary: "Ballari",
  gulbarga: "Kalaburagi",
  bijapur: "Vijayapura",
  shimoga: "Shivamogga",
  tumkur: "Tumakuru",
  chikmagalur: "Chikkamagaluru",
  davanagere: "Davangere",
  chikkaballapur: "Chik Ballapur",
  chikballapur: "Chik Ballapur",
  chamarajanagar: "Chamarajanagar",
};

interface Hit { latitude: number; longitude: number; admin1?: string }

async function findDistrict(name: string, state: string): Promise<Place | null> {
  const params = new URLSearchParams({ name: PLACE_NAMES[name.trim().toLowerCase()] ?? name, countryCode: "IN", count: "10" });
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if (!res.ok) return null;
  const hits = ((await res.json()) as { results?: Hit[] }).results ?? [];
  // Many places share a name, so it has to be in the farmer's own state.
  const hit = state ? hits.find((h) => canonicalState(h.admin1 ?? "") === state) : hits[0];
  return hit ? { lat: hit.latitude, lon: hit.longitude, source: "district" } : null;
}

async function fetchForecast({ lat, lon }: Place): Promise<Forecast> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_probability_max,wind_speed_10m_max",
    timezone: "auto",
    forecast_days: "7",
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!res.ok) throw new Error("weather unavailable");
  return res.json();
}

/** Forecast for the profile district, else the device location, else Bengaluru. */
export function useForecast(district: string, state = "") {
  const [device, setDevice] = useState<Place | null>(null);

  useEffect(() => {
    if (district) return;
    // Rounded to about 1 km before it is sent to the weather service.
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => setDevice({ lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2), source: "device" }),
      () => {},
      { timeout: 8000, maximumAge: 600_000 },
    );
  }, [district]);

  return useQuery({
    queryKey: ["weather", district, state, device?.lat, device?.lon],
    staleTime: 15 * 60_000,
    queryFn: async () => {
      const place = (district ? await findDistrict(district, state) : null) ?? device ?? BENGALURU;
      return { forecast: await fetchForecast(place), source: place.source };
    },
  });
}

/** Simple rule-based tips from the next few days of weather. */
export function farmTips({ daily }: Forecast): { icon: string; key: Key }[] {
  const soon = <T>(list: T[]) => list.slice(0, 3);
  const tips: { icon: string; key: Key }[] = [];
  if (daily.precipitation_probability_max.slice(0, 2).some((p) => (p ?? 0) >= 55)) tips.push({ icon: "🌧️", key: "tip.rain" });
  if (soon(daily.temperature_2m_max).some((t) => t >= 36)) tips.push({ icon: "🥵", key: "tip.heat" });
  if (soon(daily.temperature_2m_min).some((t) => t <= 9)) tips.push({ icon: "🥶", key: "tip.cold" });
  if (soon(daily.wind_speed_10m_max).some((w) => w >= 28)) tips.push({ icon: "💨", key: "tip.wind" });
  return tips.length ? tips : [{ icon: "✅", key: "tip.fair" }];
}
