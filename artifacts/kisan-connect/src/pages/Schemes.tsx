import { useSchemes, useUpdateProfile } from "@workspace/api-client-react";
import type { Scheme, User } from "@workspace/api-zod";
import { useState } from "react";
import { SchemeCard, type Shape } from "../components/SchemeCard";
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

  const found = data?.filter(matches) ?? [];

  // The first is large. After it come two side by side, then a wide one, and so on.
  // A card left alone on its row is made wide too, so no row has a gap.
  const layout = (i: number): { shape: Shape; wide: boolean } => {
    if (i === 0) return { shape: "lead", wide: true };
    const place = (i - 1) % 3;
    const alone = place === 0 && i === found.length - 1;
    return place === 2 || alone ? { shape: "poster", wide: true } : { shape: "plain", wide: false };
  };

  return (
    <>
      <PageTitle title={t("schemes.title")} note={t("schemes.note")} />
      <input className="field mb-4" type="search" placeholder={t("common.search")} aria-label={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
      {isError ? (
        <Failed retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-2">
          {found.map((s, i) => {
            const { shape, wide } = layout(i);
            return <SchemeCard key={s.id} scheme={s} shape={shape} className={wide ? "md:col-span-2" : "md:self-stretch"} saved={user.savedSchemes.includes(s.id)} onSave={() => toggle(s.id)} />;
          })}
        </div>
      )}
    </>
  );
}
