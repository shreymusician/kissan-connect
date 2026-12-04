import { useNearbyPrices, usePriceMap } from "@workspace/api-client-react";
import type { PriceCategory, User } from "@workspace/api-zod";
import { ChevronDown, Map as MapIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useDevicePosition } from "../hooks/useForecast";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";
import type { Mark } from "./CropMap";
import { tidy } from "./CropPrice";
import { LazyMap } from "./LazyMap";
import { MyCropsMap } from "./MyCropsMap";
import { Failed, Loading } from "./ui";

/** What the price list is showing, so the map can show the same. */
export interface Filters {
  state: string;
  district: string;
  category: PriceCategory | "";
  /** Crops picked by search or "My Crops"; undefined means every crop */
  only?: string[];
  /** "Nearest" is on: the farmer's crops at the closest mandis */
  nearest: boolean;
}

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const span = (low: number, high: number) => (low === high ? rupees(low) : `${rupees(low)} – ${rupees(high)}`);
/** Crops named on a pin's label; the rest appear when it is tapped. */
const ON_LABEL = 2;
const none = (text: string) => <p className="card text-sm text-stone-500">{text}</p>;

/** Every match of the filters, by state or by mandi town. */
function Matches({ user, state, district, category, only }: Filters & { user: User }) {
  const { t, lang } = useI18n();
  const { data, isError, refetch } = usePriceMap({ state, in: district, category, only: only?.join("|"), mine: user.crops.join("|") });
  // Kept the same between renders, or an open pin would close each time.
  const marks = useMemo(
    () =>
      (data?.spots ?? []).map((spot): Mark => {
        const place = spot.place ? tidy(spot.place) : localName(spot.state, lang);
        const count = t("map.markets").replace("{n}", String(spot.markets));
        const extra = spot.rows.length - ON_LABEL + spot.more;
        return {
          at: spot.at,
          rows: spot.rows.slice(0, ON_LABEL).map((r) => [localName(r.crop, lang), rupees(r.low)]),
          foot: [place, extra > 0 ? `+${extra}` : ""].filter(Boolean).join(" "),
          title: spot.place ? `${place}, ${localName(spot.state, lang)}` : `${place} (${count})`,
          details: [
            ...spot.rows.map((r) => ({ heading: localName(r.crop, lang), lines: [span(r.low, r.high)] })),
            ...(spot.more ? [{ heading: t("map.more").replace("{n}", String(spot.more)), lines: [] }] : []),
          ],
        };
      }),
    [data, lang, t],
  );

  if (isError) return <Failed retry={() => refetch()} />;
  if (!data) return <Loading />;
  if (!marks.length && !data.unplaced) return none(t("prices.none"));
  return (
    <>
      {marks.length > 0 && <LazyMap marks={marks} you={null} />}
      <p aria-live="polite" className="mt-2 text-xs text-stone-500">{t(data.level === "state" ? "map.byState" : "map.byTown")}</p>
      {data.unplaced > 0 && <p className="mt-1 text-xs text-stone-500">{t("map.unplaced").replace("{n}", String(data.unplaced))}</p>}
    </>
  );
}

/** The farmer's crops at the nearest mandis, narrowed the way the "Nearest" list is. */
function Closest({ user, category, only }: Filters & { user: User }) {
  const { t } = useI18n();
  const { place } = useDevicePosition();
  const crops = only ? user.crops.filter((c) => only.includes(c)) : user.crops;
  const { data, isError, refetch } = useNearbyPrices({ only: crops.join("|"), state: user.state, district: user.district, lat: place?.lat.toFixed(2), lon: place?.lon.toFixed(2) });
  const items = useMemo(() => data?.items.filter((i) => !category || i.price?.category === category) ?? [], [data, category]);

  if (!crops.length) return none(t(user.crops.length ? "prices.none" : "dash.noCrops"));
  if (isError) return <Failed retry={() => refetch()} />;
  if (!data) return <Loading />;
  if (!items.length) return none(t("prices.none"));
  return <MyCropsMap items={items} from={data.from} device={place ? [place.lat, place.lon] : null} />;
}

/** The price list as a map, folded away until asked for. Nothing is fetched before then. */
export function PricesMap({ user, ...filters }: Filters & { user: User }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-4">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-control border-2 border-leaf-600 bg-white px-4 text-left font-bold text-leaf-900">
        <MapIcon aria-hidden className="size-5 shrink-0 text-leaf-700" />
        <span className="flex-1">{t(open ? "prices.hideMap" : "prices.showMap")}</span>
        <ChevronDown aria-hidden className={`size-5 shrink-0 text-leaf-700 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="mt-3">{filters.nearest ? <Closest user={user} {...filters} /> : <Matches user={user} {...filters} />}</div>}
    </div>
  );
}
