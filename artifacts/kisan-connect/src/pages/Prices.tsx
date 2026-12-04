import { usePrices, useUpdateProfile } from "@workspace/api-client-react";
import { PRICE_CATEGORIES, type PriceCategory, type Trend, type User } from "@workspace/api-zod";
import { Star } from "lucide-react";
import { useState } from "react";
import { Chips, Failed, Loading, PageTitle } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";

const TREND: Record<Trend, string> = { rising: "📈", falling: "📉", stable: "➡️" };
const PAGE = 60;
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function Prices({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const update = useUpdateProfile();
  const [onlyMine, setOnlyMine] = useState(false);
  const follow = (crop: string) =>
    update.mutate({ crops: user.crops.includes(crop) ? user.crops.filter((c) => c !== crop) : [...user.crops, crop].slice(-40) });
  const [state, setState] = useState("");
  const [category, setCategory] = useState<PriceCategory | "">("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const { data, isError, refetch } = usePrices({ state, category });

  const needle = search.trim().toLowerCase();
  const loaded = data?.items ?? [];
  // Search works with both the English and the local crop name.
  const matches = loaded.filter(
    (p) =>
      (!onlyMine || user.crops.includes(p.crop)) &&
      (!needle || p.crop.toLowerCase().includes(needle) || localName(p.crop, lang).toLowerCase().includes(needle)),
  );
  const shown = matches.slice(0, limit);

  return (
    <>
      <PageTitle title={t("prices.title")} note={t("prices.unit")} />
      {data && (
        <p className={`mb-4 rounded-xl px-4 py-2 text-sm ${data.source === "live" ? "bg-leaf-100" : "bg-sun/20"}`}>
          {t(data.source === "live" ? "prices.live" : "prices.sample")}
        </p>
      )}
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <input className="field" type="search" placeholder={t("prices.searchCrop")} aria-label={t("prices.searchCrop")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="field" aria-label={t("prices.state")} value={state} onChange={(e) => setState(e.target.value)}>
          <option value="">{t("prices.allStates")}</option>
          {data?.states.map((s) => <option key={s} value={s}>{localName(s, lang)}</option>)}
        </select>
      </div>
      <button aria-pressed={onlyMine} onClick={() => setOnlyMine(!onlyMine)} className={`chip mb-2 ${onlyMine ? "chip-on" : ""}`}>
        ⭐ {t("prices.mine")}
      </button>
      <Chips
        value={category}
        onChange={setCategory}
        options={[{ value: "" as const, label: t("common.all") }, ...PRICE_CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) }))]}
      />
      {isError ? (
        <Failed retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : !shown.length ? (
        <p className="py-8 text-center text-stone-500">{t("prices.none")}</p>
      ) : (
        <>
        {/* Phones: columns of four, swiped left and right. */}
        <ul className="swipe mt-3 grid grid-flow-col grid-rows-4 auto-cols-[88%] sm:auto-cols-[47%] md:hidden">
          {shown.map((p) => (
            <li key={p.id} className="flex snap-start items-center gap-2 rounded-2xl bg-white py-2.5 pl-1 pr-4 ring-1 ring-black/5">
              <button onClick={() => follow(p.crop)} aria-pressed={user.crops.includes(p.crop)} aria-label={`${t("prices.follow")}: ${localName(p.crop, lang)}`} className="grid size-11 shrink-0 cursor-pointer place-items-center">
                <Star className={`size-5 ${user.crops.includes(p.crop) ? "fill-sun text-sun" : "text-stone-300"}`} />
              </button>
              <span className="min-w-0 flex-1">
                <strong className="block truncate">{localName(p.crop, lang)}</strong>
                <span className="block truncate text-xs text-stone-500">{p.market}, {localName(p.state, lang)}</span>
                <span className="block truncate text-xs text-stone-400">{rupees(p.minPrice)} – {rupees(p.maxPrice)}</span>
              </span>
              <span className="shrink-0 text-right">
                <strong className="block text-lg">{rupees(p.modalPrice)}</strong>
                <span className="text-xs text-stone-500">{p.trend ? `${TREND[p.trend]} ${t(`prices.${p.trend}`)}` : p.date}</span>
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
                  </td>
                  <td className="px-4 py-3">
                    {p.market}
                    <span className="block text-xs text-stone-500">{localName(p.state, lang)} · {p.date}</span>
                  </td>
                  <td className="px-4 py-3 font-bold">{rupees(p.modalPrice)}</td>
                  <td className="px-4 py-3">{rupees(p.minPrice)}</td>
                  <td className="px-4 py-3">{rupees(p.maxPrice)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{p.trend ? `${TREND[p.trend]} ${t(`prices.${p.trend}`)}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      {matches.length > shown.length && (
        <div className="mt-4 text-center">
          <button className="btn btn-soft" onClick={() => setLimit(limit + PAGE)}>
            {t("prices.more")} ({matches.length - shown.length})
          </button>
        </div>
      )}
    </>
  );
}
