import type { NearbyPrice } from "@workspace/api-zod";
import { MapPin } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";
import { TrendLabel } from "./ui";

/** Some mandi names arrive in capitals. */
export const tidy = (name: string) => name.replace(/\b(?!APMC\b)[A-Z]{4,}\b/g, (word) => word[0] + word.slice(1).toLowerCase());

/** One followed crop at the nearest mandi that sold it. */
export function CropPrice({ item, homeState }: { item: NearbyPrice; homeState: string }) {
  const { t, lang } = useI18n();
  const { crop, price, km } = item;
  return (
    <li className="card flex min-w-0 flex-col p-3.5">
      <strong className="break-words text-lg leading-tight">{localName(crop, lang)}</strong>
      {price ? (
        <>
          <span className="mt-1 line-clamp-2 min-h-8 text-xs leading-4 text-stone-500">
            {tidy(price.market)}
            {price.state !== homeState && `, ${localName(price.state, lang)}`}
          </span>
          <span className="mt-3 text-[clamp(1.2rem,6.4vw,1.5rem)] font-bold tabular-nums text-leaf-900">₹{price.modalPrice.toLocaleString("en-IN")}</span>
          {km !== null && (
            <span className="mt-2 flex items-start gap-1 text-xs font-semibold text-leaf-700">
              <MapPin aria-hidden className="mt-px size-3.5 shrink-0" /> {km < 5 ? t("dash.veryNear") : t("dash.kmAway").replace("{km}", String(km))}
            </span>
          )}
          <span className="mt-1 text-xs text-stone-500">{price.trend ? <TrendLabel trend={price.trend} /> : price.date}</span>
        </>
      ) : (
        <span className="mt-3 text-sm text-stone-500">{t("dash.noPrice")}</span>
      )}
    </li>
  );
}
