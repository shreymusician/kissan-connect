import { usePrices, useUpdateProfile } from "@workspace/api-client-react";
import { canonicalState, districtKey, PRICE_CATEGORIES, type PriceCategory, type User } from "@workspace/api-zod";
import { LocateFixed, MapPin, Star } from "lucide-react";
import { useState } from "react";
import { NearestPrices } from "../components/NearestPrices";
import { PricesMap } from "../components/PricesMap";
import { Select } from "../components/Select";
import { Chips, Failed, Loading, PageTitle, TrendLabel } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";

const PAGE = 60;
/** The most rows the server sends; beyond this, searching or filtering is the way. */
const MOST = 2000;
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function Prices({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const update = useUpdateProfile();
  const [onlyMine, setOnlyMine] = useState(false);
  // "Nearest" is a view of its own, so the other buttons and the place filters switch it off.
  const [nearest, setNearest] = useState(false);
  const follow = (crop: string) =>
    update.mutate({ crops: user.crops.includes(crop) ? user.crops.filter((c) => c !== crop) : [...user.crops, crop].slice(-40) });
  // A district only means something within its state, so the two are kept together.
  const [{ state, district }, setPlace] = useState({ state: "", district: "" });
  const choose = (state: string, district = "") => {
    setPlace({ state, district });
    setNearest(false);
    setLimit(PAGE);
  };
  const home = { state: canonicalState(user.state) || user.state, district: user.district };
  const atHome = Boolean(district) && state === home.state && districtKey(district) === districtKey(home.district);
  const [category, setCategory] = useState<PriceCategory | "">("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const needle = search.trim().toLowerCase();
  // Search works with both the English and the local crop name, so the names are matched here.
  const [known, setKnown] = useState<string[]>([]);
  const named = needle ? known.filter((c) => c.toLowerCase().includes(needle) || localName(c, lang).toLowerCase().includes(needle)) : null;
  const only = onlyMine ? (named ? user.crops.filter((c) => named.includes(c)) : user.crops) : named;
  const { data, isError, refetch } = usePrices({ state, in: district, category, prefer: user.state, district: user.district, only: only?.join("|"), limit: String(limit) });
  if (data && data.crops.join("|") !== known.join("|")) setKnown(data.crops);

  const shown = data?.items ?? [];
  const remaining = (data?.total ?? 0) - shown.length;
  // The chosen district stays listed, under the source's spelling, even on a day without prices.
  const listed = data?.districts ?? [];
  const match = district && listed.find((d) => districtKey(d) === districtKey(district));
  const districts = district && !match ? [district, ...listed] : listed;
  const toggle = "flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-control border-2 px-1 py-2 text-center text-[13px] font-bold leading-tight transition-colors disabled:cursor-default disabled:opacity-50 sm:min-h-12 sm:flex-row sm:gap-2 sm:text-[15px]";
  const look = (on: boolean) => `${toggle} ${on ? "border-leaf-700 bg-leaf-700 text-white" : "border-leaf-600 bg-leaf-100 text-leaf-900"}`;

  return (
    <>
      <PageTitle title={t("prices.title")} note={t("prices.unit")} />
      {data && (
        <p className={`mb-4 rounded-tag px-4 py-2 text-sm ${data.source === "live" ? "bg-leaf-100" : "bg-sun/20"}`}>
          {t(data.source === "live" ? "prices.live" : "prices.sample")}
        </p>
      )}
      <PricesMap user={user} state={state} district={district} category={category} only={only ?? undefined} nearest={nearest} />
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <input className="field" type="search" placeholder={t("prices.searchCrop")} aria-label={t("prices.searchCrop")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select
          label={t("prices.state")}
          value={state}
          onChange={(s) => choose(s)}
          options={[{ value: "", label: t("prices.allStates") }, ...(data?.states ?? []).map((s) => ({ value: s, label: localName(s, lang) }))]}
        />
        <Select
          label={t("prices.district")}
          disabled={!state}
          value={match || district}
          onChange={(d) => choose(state, d)}
          options={[{ value: "", label: t(state ? "prices.allDistricts" : "prices.pickState") }, ...districts.map((d) => ({ value: d, label: d }))]}
        />
      </div>
      <div className="mb-3 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
        <button aria-pressed={onlyMine} onClick={() => { setOnlyMine(!onlyMine); setNearest(false); setLimit(PAGE); }} className={look(onlyMine)}>
          <Star aria-hidden className={`size-5 shrink-0 ${onlyMine ? "fill-current" : ""}`} /> {t("prices.mine")}
        </button>
        <button aria-pressed={atHome} disabled={!home.state || !home.district} onClick={() => (atHome ? choose("") : choose(home.state, home.district))} className={look(atHome)}>
          <MapPin aria-hidden className="size-5 shrink-0" /> {t("prices.myDistrict")}
        </button>
        <button aria-pressed={nearest} onClick={() => { if (!nearest) { choose(""); setOnlyMine(false); } setNearest(!nearest); }} className={look(nearest)}>
          <LocateFixed aria-hidden className="size-5 shrink-0" /> {t("prices.nearest")}
        </button>
      </div>
      <Chips
        value={category}
        onChange={setCategory}
        options={[{ value: "" as const, label: t("common.all") }, ...PRICE_CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) }))]}
      />
      {nearest ? (
        <NearestPrices user={user} matches={(item) => (!named || named.includes(item.crop)) && (!category || item.price?.category === category)} />
      ) : isError ? (
        <Failed retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : !shown.length ? (
        <p className="py-8 text-center text-stone-500">{t(district ? "prices.noneDistrict" : "prices.none")}</p>
      ) : (
        <>
        {/* Phones: columns of four, swiped left and right. */}
        <ul className="swipe mt-3 grid grid-flow-col grid-rows-4 auto-cols-[88%] sm:auto-cols-[47%] md:hidden">
          {shown.map((p) => (
            <li key={p.id} className="flex snap-start items-center gap-2 rounded-panel border border-stone-300/70 bg-white py-2.5 pl-1 pr-4">
              <button onClick={() => follow(p.crop)} aria-pressed={user.crops.includes(p.crop)} aria-label={`${t("prices.follow")}: ${localName(p.crop, lang)}`} className="grid size-11 shrink-0 cursor-pointer place-items-center">
                <Star className={`size-5 ${user.crops.includes(p.crop) ? "fill-sun text-sun" : "text-stone-300"}`} />
              </button>
              <span className="min-w-0 flex-1">
                <strong className="block truncate">{localName(p.crop, lang)}</strong>
                <span className="block truncate text-xs text-stone-500">{p.market}, {localName(p.state, lang)}</span>
                <span className="block truncate font-mono text-xs text-stone-500">{rupees(p.minPrice)} – {rupees(p.maxPrice)}</span>
                {p.variety && <span className="block truncate text-xs text-stone-500">{p.variety}</span>}
              </span>
              <span className="shrink-0 text-right">
                <strong className="block text-lg tabular-nums">{rupees(p.modalPrice)}</strong>
                <span className="text-xs text-stone-500">{p.trend ? <TrendLabel trend={p.trend} /> : p.date}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="card mt-3 hidden overflow-x-auto p-0 md:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-leaf-50">
              <tr>
                {(["prices.crop", "prices.market", "prices.modal", "prices.min", "prices.max", "prices.trend"] as const).map((k) => (
                  <th key={k} className="px-4 py-3 font-semibold">{t(k)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id} className="border-t border-stone-100">
                  <td className="px-4 py-3 font-medium">
                    <button onClick={() => follow(p.crop)} aria-pressed={user.crops.includes(p.crop)} aria-label={`${t("prices.follow")}: ${localName(p.crop, lang)}`} className="mr-2 cursor-pointer align-middle">
                      <Star className={`size-4 ${user.crops.includes(p.crop) ? "fill-sun text-sun" : "text-stone-300"}`} />
                    </button>
                    {localName(p.crop, lang)}
                    {p.variety && <span className="block pl-6 text-xs font-normal text-stone-500">{p.variety}</span>}
                  </td>
                  <td className="px-4 py-3">
                    {p.market}
                    <span className="block text-xs text-stone-500">{localName(p.state, lang)} · {p.date}</span>
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums">{rupees(p.modalPrice)}</td>
                  <td className="px-4 py-3 font-mono">{rupees(p.minPrice)}</td>
                  <td className="px-4 py-3 font-mono">{rupees(p.maxPrice)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{p.trend ? <TrendLabel trend={p.trend} /> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      {!nearest && remaining > 0 && limit < MOST && (
        <div className="mt-4 text-center">
          <button className="btn btn-soft" onClick={() => setLimit(limit + PAGE)}>
            {t("prices.more")} ({remaining.toLocaleString("en-IN")})
          </button>
        </div>
      )}
    </>
  );
}
