import { useUpdateProfile } from "@workspace/api-client-react";
import type { User } from "@workspace/api-zod";
import { useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { PageTitle } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { CROPS, localName, STATES } from "../lib/names";

export function Profile({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const [, navigate] = useLocation();
  const update = useUpdateProfile();
  const [form, setForm] = useState({ name: user.name, village: user.village, district: user.district, state: user.state, crops: user.crops });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    update.mutate(form, { onSuccess: () => navigate("/app") });
  };
  const toggle = (crop: string) =>
    setForm({ ...form, crops: form.crops.includes(crop) ? form.crops.filter((c) => c !== crop) : [...form.crops, crop] });
  const input = (key: "name" | "village" | "district", label: "auth.name" | "profile.village" | "profile.district") => (
    <label className="text-sm font-semibold">
      {t(label)}
      <input className="field mt-1.5 font-normal" maxLength={60} required={key === "name"} minLength={key === "name" ? 2 : undefined} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl">
      <PageTitle title={t("profile.title")} note={`+91 ${user.phone}`} />
      <div className="card grid gap-4 sm:grid-cols-2">
        {input("name", "auth.name")}
        {input("village", "profile.village")}
        {input("district", "profile.district")}
        <label className="text-sm font-semibold">
          {t("profile.state")}
          <select className="field mt-1.5 font-normal" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
            <option value="">—</option>
            {STATES.map((s) => <option key={s} value={s}>{localName(s, lang)}</option>)}
          </select>
        </label>
      </div>
      <fieldset className="card mt-4">
        <legend className="sr-only">{t("profile.crops")}</legend>
        <p aria-hidden className="font-display mb-3 text-lg font-bold">🌾 {t("profile.crops")}</p>
        <div className="flex flex-wrap gap-2">
          {CROPS.map((crop) => (
            <button type="button" key={crop} aria-pressed={form.crops.includes(crop)} onClick={() => toggle(crop)} className={`chip ${form.crops.includes(crop) ? "chip-on" : ""}`}>
              {localName(crop, lang)}
            </button>
          ))}
        </div>
      </fieldset>
      {update.isError && <p role="alert" className="mt-3 text-sm text-red-700">{t("common.error")}</p>}
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.6rem)] mt-4 lg:static">
        <button className="btn w-full text-base shadow-lg sm:w-auto sm:px-10 lg:shadow-none" disabled={update.isPending}>{t("profile.save")}</button>
      </div>
    </form>
  );
}
