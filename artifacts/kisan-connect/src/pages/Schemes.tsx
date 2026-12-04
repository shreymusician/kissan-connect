import { useSchemes, useUpdateProfile } from "@workspace/api-client-react";
import type { Scheme, User } from "@workspace/api-zod";
import { Bookmark, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Failed, Loading, PageTitle } from "../components/ui";
import { useI18n } from "../lib/i18n";

export function Schemes({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const { data, isError, refetch } = useSchemes();
  const [search, setSearch] = useState("");
  const update = useUpdateProfile();
  const toggle = (id: string) =>
    update.mutate({ savedSchemes: user.savedSchemes.includes(id) ? user.savedSchemes.filter((s) => s !== id) : [...user.savedSchemes, id] });
  const matches = (s: Scheme) =>
    `${s.name[lang]} ${s.name.en} ${s.description[lang]}`.toLowerCase().includes(search.trim().toLowerCase());

  return (
    <>
      <PageTitle title={t("schemes.title")} note={t("schemes.note")} />
      <input className="field mb-4" type="search" placeholder={t("common.search")} aria-label={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
      {isError ? (
        <Failed retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className="swipe items-stretch md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:px-0">
          {data.filter(matches).map((s) => (
            <article key={s.id} className="card flex w-[88%] flex-col gap-3 sm:w-[60%] md:w-auto">
              <div>
                <span className="rounded-full bg-leaf-50 px-2.5 py-1 text-xs font-semibold text-leaf-700">
                  {s.level === "central" ? t("schemes.central") : (s.state ?? t("schemes.state"))}
                </span>
                <h2 className="mt-2 text-lg font-bold">{s.name[lang]}</h2>
                <p className="text-sm text-stone-600">{s.description[lang]}</p>
              </div>
              <dl className="space-y-2 text-sm">
                {([["schemes.benefit", s.benefit], ["schemes.eligibility", s.eligibility], ["schemes.apply", s.howToApply]] as const).map(([label, value]) => (
                  <div key={label}>
                    <dt className="font-semibold">{t(label)}</dt>
                    <dd className="text-stone-600">{value[lang]}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto flex flex-wrap gap-2">
                <button className="btn" onClick={() => toggle(s.id)} aria-pressed={user.savedSchemes.includes(s.id)}>
                  <Bookmark className={`size-4 ${user.savedSchemes.includes(s.id) ? "fill-current" : ""}`} />
                  {t(user.savedSchemes.includes(s.id) ? "schemes.savedLabel" : "schemes.save")}
                </button>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn btn-soft">
                  {t("schemes.official")} <ExternalLink className="size-4" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
