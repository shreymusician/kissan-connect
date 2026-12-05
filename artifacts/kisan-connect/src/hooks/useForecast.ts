import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { canonicalState } from "@workspace/api-zod";
import { CircleCheck, CloudRain, ThermometerSnowflake, ThermometerSun, Wind, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useI18n, type Key } from "../lib/i18n";
import { localName } from "../lib/names";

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

interface Place { lat: number; lon: number }

/** How long to wait for any position before settling for the district. */
const GIVE_UP_AFTER = 30_000;

/** While developing, tells the terminal why a position did or did not arrive. Never sends coordinates. */
function note(event: string, detail: Record<string, unknown> = {}) {
  if (import.meta.env.DEV) void fetch("/__kc-location", { method: "POST", body: JSON.stringify({ event, ...detail }) }).catch(() => {});
}

/** Postal district names the weather service knows under another name or town. */
const PLACE_NAMES: Record<string, string> = {
  bangalore: "Bengaluru",
  "bangalore rural": "Bengaluru",
  mysore: "Mysuru",
  mangalore: "Mangaluru",
  chickmagalur: "Chikkamagaluru",
  chikkamagalur: "Chikkamagaluru",
  "bengaluru urban": "Bengaluru",
  ramanagara: "Channapatna",
  ramanagar: "Channapatna",
  chikkaballapura: "Chik Ballapur",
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
  return hit ? { lat: hit.latitude, lon: hit.longitude } : null;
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

/**
 * The device's position, asked for as soon as something on screen needs it.
 * Browsers only allow this on https:// pages and on localhost.
 */
export function useDevicePosition() {
  const [place, setPlace] = useState<Place | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    setUnavailable(false);
    if (!window.isSecureContext || !navigator.geolocation) {
      note("blocked", { secure: window.isSecureContext, supported: Boolean(navigator.geolocation) });
      return setUnavailable(true);
    }
    let active = true;
    let precise = false;
    let found = false;
    const failed = new Set<string>();

    const accept = (kind: "quick" | "precise") => ({ coords }: GeolocationPosition) => {
      // A rough answer that arrives late must not replace a sharp one.
      if (!active || (kind === "quick" && precise)) return;
      if (!found || (kind === "precise" && !precise)) note("position", { kind, accuracyMetres: Math.round(coords.accuracy) });
      precise ||= kind === "precise";
      found = true;
      setUnavailable(false);
      // Four decimals is about 10 metres.
      const next = { lat: +coords.latitude.toFixed(4), lon: +coords.longitude.toFixed(4) };
      // Ignore jitter of a few hundred metres, which cannot change the forecast.
      setPlace((last) => (last && Math.abs(last.lat - next.lat) < 0.003 && Math.abs(last.lon - next.lon) < 0.003 ? last : next));
    };
    const refuse = (kind: "quick" | "precise") => (error: GeolocationPositionError) => {
      if (!active || failed.has(kind)) return;
      failed.add(kind);
      note("error", { kind, code: error.code, message: error.message });
      if (!found && (error.code === error.PERMISSION_DENIED || failed.size === 2)) setUnavailable(true);
    };

    // Two requests: network positioning answers quickly, even indoors; GPS then sharpens it.
    navigator.geolocation.getCurrentPosition(accept("quick"), refuse("quick"), { enableHighAccuracy: false, timeout: 20_000, maximumAge: 300_000 });
    const watch = navigator.geolocation.watchPosition(accept("precise"), refuse("precise"), { enableHighAccuracy: true, timeout: GIVE_UP_AFTER, maximumAge: 0 });
    const timer = window.setTimeout(() => {
      if (found) return;
      note("no answer", { afterSeconds: GIVE_UP_AFTER / 1000 });
      setUnavailable(true);
    }, GIVE_UP_AFTER);

    // Start over if permission is granted or withdrawn while the page is open.
    let permission: PermissionStatus | undefined;
    navigator.permissions?.query({ name: "geolocation" }).then(
      (status) => {
        if (!active) return;
        permission = status;
        note("permission", { state: status.state });
        status.onchange = () => status.state !== "prompt" && retry();
      },
      () => {},
    );

    return () => {
      active = false;
      window.clearTimeout(timer);
      navigator.geolocation.clearWatch(watch);
      if (permission) permission.onchange = null;
    };
  }, [attempt, retry]);

  return { place, unavailable, retry };
}

/** Older English spellings the place-name service still returns. */
export const CURRENT_SPELLING: Record<string, string> = {
  Chikmagalur: "Chikkamagaluru",
  Chickmagalur: "Chikkamagaluru",
  Bangalore: "Bengaluru",
  Mysore: "Mysuru",
  Mangalore: "Mangaluru",
  Belgaum: "Belagavi",
  Bellary: "Ballari",
  Gulbarga: "Kalaburagi",
  Bijapur: "Vijayapura",
  Shimoga: "Shivamogga",
  Tumkur: "Tumakuru",
  // In Kannada the town comes back as "Chikkamagaluru city".
  "ಚಿಕ್ಕಮಗಳೂರು ನಗರ": "ಚಿಕ್ಕಮಗಳೂರು",
};

/** The name of the place at a position, such as "Chikkamagaluru, Karnataka". "" if it cannot be found. */
async function placeName({ lat, lon }: Place, language: string): Promise<string> {
  // Three decimals, about 100 metres, is plenty to name a village or town.
  const params = new URLSearchParams({ latitude: lat.toFixed(3), longitude: lon.toFixed(3), localityLanguage: language });
  try {
    const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
    if (!res.ok) return "";
    const found = (await res.json()) as { locality?: string; city?: string; principalSubdivision?: string };
    const name = found.locality || found.city || "";
    return [CURRENT_SPELLING[name] ?? name, found.principalSubdivision].filter(Boolean).join(", ");
  } catch {
    // The forecast still matters without a name.
    return "";
  }
}

/** Forecast for where the device is. If that is not shared, for the profile's district. */
export function useForecast(district: string, state = "") {
  const { lang } = useI18n();
  const { place, unavailable, retry } = useDevicePosition();

  const query = useQuery({
    queryKey: ["weather", district, state, place?.lat, place?.lon, lang],
    // The district forecast shows straight away and is swapped once the position arrives.
    enabled: Boolean(place || district || unavailable),
    placeholderData: keepPreviousData,
    staleTime: 15 * 60_000,
    queryFn: async () => {
      const at = place ?? (district ? await findDistrict(district, state) : null);
      if (!place) note("district", { name: district, state, found: Boolean(at) });
      // Better no forecast than one for somewhere else.
      if (!at) throw new Error("weather unavailable");
      // The name travels with its forecast, so the two can never disagree.
      const [forecast, name] = await Promise.all([
        fetchForecast(at),
        place ? placeName(place, lang) : [CURRENT_SPELLING[district] ?? district, state].map((part) => localName(part, lang)).filter(Boolean).join(", "),
      ]);
      return { forecast, name };
    },
  });

  return {
    /** The device's own position, once shared */
    place,
    data: query.data,
    // While a position may still arrive, a missing district is not yet a failure.
    isError: query.isError && Boolean(place || unavailable),
    retry: () => {
      retry();
      void query.refetch();
    },
  };
}

/** Simple rule-based tips from the next few days of weather. */
export function farmTips({ daily }: Forecast): { Icon: LucideIcon; key: Key }[] {
  const soon = <T>(list: T[]) => list.slice(0, 3);
  const tips: { Icon: LucideIcon; key: Key }[] = [];
  if (daily.precipitation_probability_max.slice(0, 2).some((p) => (p ?? 0) >= 55)) tips.push({ Icon: CloudRain, key: "tip.rain" });
  if (soon(daily.temperature_2m_max).some((t) => t >= 36)) tips.push({ Icon: ThermometerSun, key: "tip.heat" });
  if (soon(daily.temperature_2m_min).some((t) => t <= 9)) tips.push({ Icon: ThermometerSnowflake, key: "tip.cold" });
  if (soon(daily.wind_speed_10m_max).some((w) => w >= 28)) tips.push({ Icon: Wind, key: "tip.wind" });
  return tips.length ? tips : [{ Icon: CircleCheck, key: "tip.fair" }];
}
