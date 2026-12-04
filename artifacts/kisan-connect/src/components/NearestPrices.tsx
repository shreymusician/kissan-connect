import { useNearbyPrices } from "@workspace/api-client-react";
import type { NearbyPrice, User } from "@workspace/api-zod";
import { useDevicePosition } from "../hooks/useForecast";
import { useI18n } from "../lib/i18n";
import { CropPrice } from "./CropPrice";
import { Failed, Loading } from "./ui";

/**
 * Each of the farmer's crops at the nearest mandi that sold it. Measured from the device, and from
 * the profile's district until a position is shared. It is only asked for once this is shown.
 */
export function NearestPrices({ user, matches }: { user: User; matches: (item: NearbyPrice) => boolean }) {
  const { t } = useI18n();
  const { place, unavailable } = useDevicePosition();
  const { data, isError, refetch } = useNearbyPrices({ only: user.crops.join("|"), state: user.state, district: user.district, lat: place?.lat.toFixed(2), lon: place?.lon.toFixed(2) });

  if (!user.crops.length) return <p className="py-8 text-center text-stone-500">{t("dash.noCrops")}</p>;
  if (isError) return <Failed retry={() => refetch()} />;
  if (!data) return <Loading />;
  const shown = data.items.filter(matches);
  return (
    <>
      <p aria-live="polite" className="mb-3 mt-3 text-sm text-stone-500">{t(place ? "prices.fromHere" : unavailable ? "prices.fromDistrict" : "prices.locating")}</p>
      {shown.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((item) => <CropPrice key={item.crop} item={item} homeState={user.state} />)}
        </ul>
      ) : (
        <p className="py-8 text-center text-stone-500">{t("prices.none")}</p>
      )}
    </>
  );
}
