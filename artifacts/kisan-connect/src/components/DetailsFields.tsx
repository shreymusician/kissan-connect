import { usePincode } from "@workspace/api-client-react";
import { AGE_LIMITS, cropsFor, EDUCATION, GENDERS, type Education, type Gender } from "@workspace/api-zod";
import { CalendarDays, Check, LoaderCircle, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../lib/i18n";
import { CROPS, localName, STATES } from "../lib/names";

/** The details collected at sign-up and edited on the profile page. */
export interface Details {
  gender: Gender | "";
  dob: string;
  pincode: string;
  district: string;
  state: string;
  education: Education | "";
  hasFarm: boolean | null;
  /** Kept as typed; turned into a number when sent. */
  farmSize: string;
  crops: string[];
}

type Patch = (changes: Partial<Details>) => void;
type Props = { value: Details; set: Patch };

/** A set of buttons to pick one from: side by side, or stacked as a list. */
function Choice<T extends string | boolean>({ label, options, value, onChange, list = false }: { label: string; options: { value: T; label: string }[]; value: T | "" | null; onChange: (v: T) => void; list?: boolean }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className={`flex gap-2 ${list ? "flex-col" : "flex-wrap"}`}>
        {options.map((o) => (
          <button type="button" key={String(o.value)} aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={`chip min-h-11 ${list ? "flex items-center justify-between gap-3 text-left" : "flex-1"} ${value === o.value ? "chip-on" : ""}`}>
            {o.label}
            {list && <Check aria-hidden className={`size-5 shrink-0 ${value === o.value ? "" : "invisible"}`} />}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function GenderField({ value, set }: Props) {
  const { t } = useI18n();
  return <Choice list label={t("details.gender")} value={value.gender} onChange={(gender) => set({ gender })} options={GENDERS.map((g) => ({ value: g, label: t(`details.${g}`) }))} />;
}

const yearsAgo = (years: number) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toISOString().slice(0, 10);
};

export function DobField({ value, set }: Props) {
  const { t } = useI18n();
  return (
    <label className="block text-sm font-semibold">
      {t("details.dob")}
      <span className="relative mt-1.5 block">
        <input type="date" className={`field appearance-none font-normal ${value.dob ? "" : "pointer-coarse:[&::-webkit-calendar-picker-indicator]:opacity-0 pointer-coarse:[&::-webkit-datetime-edit]:opacity-0"}`} autoComplete="bday" min={yearsAgo(AGE_LIMITS.max)} max={yearsAgo(AGE_LIMITS.min)} value={value.dob} onChange={(e) => set({ dob: e.target.value })} />
        {/* Phones leave an empty date box completely blank, so say what it is for. */}
        {!value.dob && (
          <span aria-hidden className="pointer-events-none absolute inset-0 hidden items-center justify-between gap-2 px-4 font-normal text-stone-400 pointer-coarse:flex">
            {t("details.dobHint")}
            <CalendarDays className="size-5 shrink-0 text-leaf-600" />
          </span>
        )}
      </span>
    </label>
  );
}

export function EducationField({ value, set }: Props) {
  const { t } = useI18n();
  return <Choice list label={t("details.education")} value={value.education} onChange={(education) => set({ education })} options={EDUCATION.map((e) => ({ value: e, label: t(`details.${e}`) }))} />;
}

/** Pincode first; city and state fill themselves in and can still be corrected. */
export function PlaceFields({ value, set }: Props) {
  const { t, lang } = useI18n();
  const lookup = usePincode(value.pincode);
  // The pincode whose answer has already been copied in, so later corrections are left alone.
  const filled = useRef(value.district && value.state ? value.pincode : "");
  const found = lookup.data;
  useEffect(() => {
    if (!found || filled.current === found.pincode) return;
    filled.current = found.pincode;
    set({ state: found.state, district: found.district });
  }, [found, set]);

  const complete = value.pincode.length === 6;
  const unknown = complete && lookup.isError;

  return (
    <div className="space-y-4">
      <label className="block text-sm font-semibold">
        {t("details.pincode")}
        <span className="relative mt-1.5 block">
          <input
            className="field pr-11 font-normal tracking-widest"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={value.pincode}
            onChange={(e) => {
              const pincode = e.target.value.replace(/\D/g, "").slice(0, 6);
              if (pincode === value.pincode) return;
              filled.current = "";
              set({ pincode, state: "", district: "" });
            }}
          />
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-leaf-600">
            {complete && lookup.isFetching ? <LoaderCircle className="size-5 animate-spin" /> : <MapPin className="size-5" />}
          </span>
        </span>
      </label>
      {/* Nothing left to say once the city and state have been found. */}
      {found?.source !== "postal" && (
        <p role="status" className={`-mt-2 text-xs ${unknown ? "text-red-700" : "text-stone-500"}`}>
          {t(unknown ? "details.pinUnknown" : complete && lookup.isFetching ? "details.pinLooking" : found ? "details.pinPartly" : "details.pinHint")}
        </p>
      )}
      {((complete && !lookup.isFetching) || (!value.pincode && (value.district || value.state))) && (
        <div className="grid grid-cols-2 gap-3">
          <label className="block min-w-0 text-sm font-semibold">
            {t("details.city")}
            <input className="field mt-1.5 font-normal" maxLength={60} autoComplete="address-level2" value={value.district} onChange={(e) => set({ district: e.target.value })} />
          </label>
          <label className="block min-w-0 text-sm font-semibold">
            {t("profile.state")}
            <select className="field mt-1.5 font-normal" value={value.state} onChange={(e) => set({ state: e.target.value })}>
              <option value="">—</option>
              {STATES.map((s) => <option key={s} value={s}>{localName(s, lang)}</option>)}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}

/** Asks about a farm, then its size and crops. The crops offered follow the pincode's area. */
export function FarmFields({ value, set }: Props) {
  const { t, lang } = useI18n();
  const [all, setAll] = useState(false);
  const local = cropsFor(value.state, value.district);
  // Anything already chosen stays visible, wherever it is grown.
  const shown = all ? [...new Set([...local, ...CROPS])] : [...local, ...value.crops.filter((c) => !local.includes(c))];
  const toggle = (crop: string) =>
    set({ crops: value.crops.includes(crop) ? value.crops.filter((c) => c !== crop) : [...value.crops, crop].slice(0, 40) });
  const where = [value.district, value.state && localName(value.state, lang)].filter(Boolean).join(", ");

  return (
    <div className="space-y-4">
      <Choice label={t("details.hasFarm")} value={value.hasFarm} onChange={(hasFarm) => set({ hasFarm })} options={[{ value: true, label: t("details.yes") }, { value: false, label: t("details.no") }]} />
      {value.hasFarm && (
        <>
          <label className="block text-sm font-semibold">
            {t("details.farmSize")}
            <input type="number" className="field mt-1.5 font-normal" inputMode="decimal" min="0.01" max="10000" step="any" value={value.farmSize} onChange={(e) => set({ farmSize: e.target.value })} />
          </label>
          <fieldset>
            <legend className="text-sm font-semibold">{t("details.crops")}</legend>
            <p className="mb-2 mt-0.5 text-xs text-stone-500">
              {t("details.cropsHint")}
              {where && (
                <span className="ml-2 inline-flex items-center gap-1 align-bottom font-semibold">
                  <MapPin aria-hidden className="size-3.5 text-leaf-600" /> {where}
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              {shown.map((crop) => (
                <button type="button" key={crop} aria-pressed={value.crops.includes(crop)} onClick={() => toggle(crop)} className={`chip ${value.crops.includes(crop) ? "chip-on" : ""}`}>
                  {localName(crop, lang)}
                </button>
              ))}
            </div>
            <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-2 min-h-10 cursor-pointer text-sm font-semibold text-leaf-700 underline">
              {t(all ? "details.fewerCrops" : "details.allCrops")}
            </button>
          </fieldset>
        </>
      )}
    </div>
  );
}
