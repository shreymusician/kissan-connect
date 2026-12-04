import type { NearbyPrice, Price } from "@workspace/api-zod";
import { useMemo } from "react";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";
import type { Mark, Spot } from "./CropMap";
import { tidy } from "./CropPrice";
import { LazyMap } from "./LazyMap";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
type Found = NearbyPrice & { price: Price; at: Spot };
const onMap = (item: NearbyPrice): item is Found => item.price !== null && item.at !== null;

/** The map of the farmer's crops at their nearest mandis, with a line for any that cannot be pinned. */
export function MyCropsMap({ items, from, device }: { items: NearbyPrice[]; from: Spot | null; device: Spot | null }) {
  const { t, lang } = useI18n();
  const marks = useMemo(() => {
    // Crops sold in the same town share one pin.
    const towns = new Map<string, Found[]>();
    for (const item of items.filter(onMap)) towns.set(item.at.join(), [...(towns.get(item.at.join()) ?? []), item]);
    return [...towns.values()].map((here): Mark => {
      const market = tidy(here[0]!.price.market);
      return {
        at: here[0]!.at,
        rows: here.map((i) => [localName(i.crop, lang), rupees(i.price.modalPrice)]),
        foot: market,
        title: `${market}, ${localName(here[0]!.price.state, lang)}`,
        details: here.map(({ crop, price, km }) => ({
          heading: `${localName(crop, lang)}: ${rupees(price.modalPrice)}`,
          lines: [`${rupees(price.minPrice)} – ${rupees(price.maxPrice)} · ${price.date}`, ...(km === null ? [] : [km < 5 ? t("dash.veryNear") : t("dash.kmAway").replace("{km}", String(km))])],
        })),
      };
    });
  }, [items, lang, t]);
  const at = device ?? from;
  const none = items.filter((i) => !i.price);
  const unplaced = items.filter((i) => i.price && !i.at);
  return (
    <>
      <LazyMap marks={marks} you={at && { at, label: t(device ? "dash.you" : "dash.yourDistrict") }} />
      <p className="mt-2 text-xs text-stone-500">{t("dash.mapHint")}</p>
      {unplaced.map(({ crop, price }) => (
        <p key={crop} className="mt-2 text-sm">
          <strong>{localName(crop, lang)}</strong>: {rupees(price!.modalPrice)}, {price!.market} ({t("dash.notOnMap")})
        </p>
      ))}
      {none.length > 0 && (
        <p className="mt-2 text-sm text-stone-600">
          {t("dash.noPrice")}: <strong>{none.map((i) => localName(i.crop, lang)).join(", ")}</strong>
        </p>
      )}
    </>
  );
}
