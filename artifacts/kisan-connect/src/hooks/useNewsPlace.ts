import { useQuery } from "@tanstack/react-query";
import { canonicalState, type User } from "@workspace/api-zod";
import { CURRENT_SPELLING } from "./useForecast";

/** Which district a position is in. Null when the place-name service cannot say. */
async function districtAt(lat: number, lon: number): Promise<{ district: string; state: string } | null> {
  // Two decimals, about a kilometre, is plenty to name a district.
  const params = new URLSearchParams({ latitude: lat.toFixed(2), longitude: lon.toFixed(2), localityLanguage: "en" });
  const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
  if (!res.ok) throw new Error("place unavailable");
  const found = (await res.json()) as { city?: string; principalSubdivision?: string; localityInfo?: { administrative?: { name: string }[] } };
  const named = found.localityInfo?.administrative?.find((a) => / district$/i.test(a.name))?.name.replace(/ district$/i, "");
  const state = canonicalState(found.principalSubdivision ?? "");
  const written = named || found.city || "";
  const district = CURRENT_SPELLING[written] ?? written;
  return state && district ? { district, state } : null;
}

/** The place news should be about: where the device is, or the profile's district if that is not shared. */
export function useNewsPlace(user: User, place: { lat: number; lon: number } | null) {
  const lat = place?.lat.toFixed(2);
  const lon = place?.lon.toFixed(2);
  const here = useQuery({
    queryKey: ["district-at", lat, lon],
    enabled: Boolean(place),
    staleTime: Infinity,
    queryFn: () => districtAt(place!.lat, place!.lon),
  });
  return here.data ? { ...here.data, fromDevice: true } : { district: user.district, state: user.state, fromDevice: false };
}
