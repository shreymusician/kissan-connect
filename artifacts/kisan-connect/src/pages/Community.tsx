import { useCreatePost, useDeletePost, useLikePost, usePosts, useReply } from "@workspace/api-client-react";
import { POST_CATEGORIES, type Post, type PostCategory } from "@workspace/api-zod";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, MessageCircle, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Select } from "../components/Select";
import { Chips, Failed, Loading, PageTitle } from "../components/ui";
import { useTranslate } from "../hooks/useTranslate";
import { formatDate, useI18n } from "../lib/i18n";

function NewPostForm() {
  const { t } = useI18n();
  const create = useCreatePost();
  const [category, setCategory] = useState<PostCategory>("general");
  const [content, setContent] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    create.mutate({ category, content }, { onSuccess: () => setContent("") });
  };

  return (
    <form onSubmit={submit} className="card mb-5 grid grid-cols-[minmax(0,1fr)_auto] gap-3">
      <label className="col-span-2 block text-sm font-semibold">
        {t("community.content")}
        <textarea className="field mt-1.5 font-normal" required rows={3} maxLength={2000} value={content} onChange={(e) => setContent(e.target.value)} />
      </label>
      <Select
        label={t("community.category")}
        className="min-w-0 sm:w-56"
        value={category}
        onChange={setCategory}
        options={POST_CATEGORIES.map((c) => ({ value: c, label: t(`community.${c}`) }))}
      />
      <button className="btn min-h-12 px-6" disabled={create.isPending}>{t("community.post")}</button>
      {create.isError && <p role="alert" className="col-span-2 text-sm text-red-700">{t("common.error")}</p>}
    </form>
  );
}

function PostCard({ post, tr }: { post: Post; tr: (s: string) => string }) {
  const { t, lang } = useI18n();
  const like = useLikePost();
  const reply = useReply();
  const remove = useDeletePost();
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    reply.mutate({ id: post.id, content }, { onSuccess: () => setContent("") });
  };

  return (
    <motion.article layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <strong>{post.author}</strong>
        <span className="text-stone-500">{[post.location, formatDate(post.createdAt, lang)].filter(Boolean).join(" · ")}</span>
        <span className="ml-auto rounded-tag bg-leaf-50 px-2.5 py-0.5 text-xs font-semibold text-leaf-700">{t(`community.${post.category}`)}</span>
      </div>
      <p className="whitespace-pre-wrap break-words">{tr(post.content)}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn btn-soft" onClick={() => like.mutate(post.id)} disabled={like.isPending} aria-pressed={post.likedByMe} aria-label={t("community.like")}>
          <Heart className={`size-4 ${post.likedByMe ? "fill-current" : ""}`} /> {post.likes}
        </button>
        <button className="btn btn-soft" onClick={() => setOpen(!open)} aria-expanded={open}>
          <MessageCircle className="size-4" /> {t("community.replies")} {post.replies.length}
        </button>
        {post.mine && (
          <button className="btn ml-auto bg-red-50 text-red-700 hover:bg-red-100" disabled={remove.isPending} aria-label={t("community.delete")} onClick={() => confirm(t("community.confirmDelete")) && remove.mutate(post.id)}>
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 space-y-2 border-l-2 border-leaf-100 pl-3">
              {post.replies.map((r) => (
                <p key={r.id} className="break-words text-sm"><strong>{r.author}:</strong> {tr(r.content)}</p>
              ))}
              <form onSubmit={submit} className="grid gap-2 p-0.5 sm:grid-cols-[1fr_auto] sm:items-end">
                <label className="block text-sm font-semibold">
                  {t("community.writeReply")}
                  <input className="field mt-1.5 font-normal" required maxLength={1000} value={content} onChange={(e) => setContent(e.target.value)} />
                </label>
                <button className="btn" disabled={reply.isPending}>{t("community.reply")}</button>
              </form>
              {reply.isError && <p role="alert" className="text-sm text-red-700">{t("common.error")}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export function Community() {
  const { t } = useI18n();
  const { data, isError, refetch } = usePosts();
  const [filter, setFilter] = useState<PostCategory | "">("");
  const shown = (data ?? []).filter((p) => !filter || p.category === filter);
  const tr = useTranslate(shown.slice(0, 30).flatMap((p) => [p.content, ...p.replies.map((r) => r.content)]));

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t("community.title")} />
      <NewPostForm />
      <Chips value={filter} onChange={setFilter} options={[{ value: "" as const, label: t("common.all") }, ...POST_CATEGORIES.map((c) => ({ value: c, label: t(`community.${c}`) }))]} />
      <div className="mt-3 space-y-3">
        {isError ? (
          <Failed retry={() => refetch()} />
        ) : !data ? (
          <Loading />
        ) : !shown.length ? (
          <p className="py-8 text-center text-stone-500">{t("community.empty")}</p>
        ) : (
          shown.map((p) => <PostCard key={p.id} post={p} tr={tr} />)
        )}
      </div>
    </div>
  );
}
