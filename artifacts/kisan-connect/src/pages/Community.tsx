import { useCreatePost, usePosts } from "@workspace/api-client-react";
import { districtKey, POST_CATEGORIES, type PostCategory, type User } from "@workspace/api-zod";
import { MapPin, PenLine, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Avatar, PostCard, SUBJECTS } from "../components/PostCard";
import { Chips, Failed, Loading, PageTitle } from "../components/ui";
import { useTranslate } from "../hooks/useTranslate";
import { useI18n } from "../lib/i18n";
import { localName } from "../lib/names";

/** One line until it is tapped, then the whole form. */
function Composer({ user }: { user: User }) {
  const { t } = useI18n();
  const create = useCreatePost();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<PostCategory>("general");
  const [content, setContent] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    create.mutate({ category, content }, { onSuccess: () => { setContent(""); setOpen(false); } });
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-full cursor-pointer items-center gap-3 rounded-panel bg-field p-4 text-left text-white transition active:scale-[0.99]">
        <Avatar name={user.name} />
        <span className="min-w-0 flex-1 rounded-control bg-white px-3 py-3 text-[15px] text-stone-500">{t("community.share")}</span>
        <PenLine aria-hidden className="size-6 shrink-0 text-sun" />
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-3 border-leaf-600">
      <label className="block text-sm font-semibold">
        {t("community.content")}
        <textarea autoFocus className="field mt-1.5 font-normal" required rows={4} maxLength={2000} value={content} onChange={(e) => setContent(e.target.value)} />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">{t("community.category")}</legend>
        <div className="flex flex-wrap gap-2">
          {POST_CATEGORIES.map((c) => {
            const { Icon } = SUBJECTS[c];
            return (
              <button type="button" key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={`chip inline-flex items-center gap-1.5 ${category === c ? "chip-on" : ""}`}>
                <Icon aria-hidden className="size-4" /> {t(`community.${c}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
      {create.isError && <p role="alert" className="text-sm text-red-700">{t("common.error")}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-soft min-h-12" onClick={() => setOpen(false)}>{t("community.cancel")}</button>
        <button className="btn min-h-12 flex-1" disabled={create.isPending}>{t("community.post")}</button>
      </div>
    </form>
  );
}

export function Community({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const { data, isError, refetch } = usePosts();
  const [filter, setFilter] = useState<PostCategory | "">("");
  const [nearOnly, setNearOnly] = useState(false);

  // A post's place is written "village, district"; districts are matched however they are spelt.
  const home = user.district ? districtKey(user.district) : "";
  const isNear = (location: string) => Boolean(home) && location.split(",").some((part) => districtKey(part) === home);
  const shown = (data ?? []).filter((p) => (!filter || p.category === filter) && (!nearOnly || isNear(p.location)));
  const tr = useTranslate(shown.slice(0, 30).flatMap((p) => [p.content, ...p.replies.map((r) => r.content)]));

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t("community.title")} />
      <Composer user={user} />

      {home && (
        <div role="group" className="mt-4 grid grid-cols-2 gap-1 rounded-control bg-leaf-100 p-1">
          {([[false, Users, t("community.everyone")], [true, MapPin, localName(user.district, lang)]] as const).map(([near, Icon, label]) => (
            <button key={String(near)} type="button" aria-pressed={nearOnly === near} onClick={() => setNearOnly(near)} className={`flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-control px-2 text-sm font-semibold transition ${nearOnly === near ? "bg-leaf-700 text-white" : "text-leaf-900"}`}>
              <Icon aria-hidden className="size-4 shrink-0" /> <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mt-3">
        <Chips
          value={filter}
          onChange={setFilter}
          options={[
            { value: "" as const, label: t("common.all") },
            ...POST_CATEGORIES.map((c) => {
              const { Icon } = SUBJECTS[c];
              return { value: c, label: <span className="inline-flex items-center gap-1.5"><Icon aria-hidden className="size-4" /> {t(`community.${c}`)}</span> };
            }),
          ]}
        />
      </div>

      <div className="mt-3 space-y-4">
        {isError ? (
          <Failed retry={() => refetch()} />
        ) : !data ? (
          <Loading />
        ) : !shown.length ? (
          <p className="py-8 text-center text-stone-500">{t(nearOnly ? "community.noneNear" : "community.empty")}</p>
        ) : (
          shown.map((p) => <PostCard key={p.id} post={p} tr={tr} near={isNear(p.location)} />)
        )}
      </div>
    </div>
  );
}
