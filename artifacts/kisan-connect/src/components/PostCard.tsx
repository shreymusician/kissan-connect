import { useDeletePost, useLikePost, useReply } from "@workspace/api-client-react";
import type { Post, PostCategory } from "@workspace/api-zod";
import { AnimatePresence, motion } from "framer-motion";
import { Bug, CloudSun, Heart, IndianRupee, MapPin, MessageCircle, MessagesSquare, PawPrint, SendHorizontal, Trash2, type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { timeAgo, useI18n } from "../lib/i18n";

/** Each subject has its own sign and colour: the label, and the stripe down the side of a post. */
export const SUBJECTS: Record<PostCategory, { Icon: LucideIcon; tag: string; stripe: string }> = {
  general: { Icon: MessagesSquare, tag: "bg-leaf-100 text-leaf-900", stripe: "border-l-leaf-600" },
  "crop-disease": { Icon: Bug, tag: "bg-rose-100 text-rose-900", stripe: "border-l-rose-600" },
  weather: { Icon: CloudSun, tag: "bg-sky-100 text-sky-900", stripe: "border-l-sky-600" },
  market: { Icon: IndianRupee, tag: "bg-amber-100 text-amber-900", stripe: "border-l-sun" },
  livestock: { Icon: PawPrint, tag: "bg-orange-100 text-orange-900", stripe: "border-l-orange-700" },
};

const FACES = ["bg-leaf-700", "bg-sky-800", "bg-rose-800", "bg-amber-800", "bg-indigo-800", "bg-stone-700"];

/** A person's initial on a colour that stays the same for that name. */
export function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  const letters = [...name.trim()];
  const face = FACES[letters.reduce((sum, c) => sum + c.codePointAt(0)!, 0) % FACES.length];
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-display font-bold uppercase text-white ${face} ${small ? "size-8 text-sm" : "size-12 text-xl"}`}>
      {letters[0] ?? "?"}
    </span>
  );
}

export function PostCard({ post, tr, near }: { post: Post; tr: (s: string) => string; near: boolean }) {
  const { t, lang } = useI18n();
  const like = useLikePost();
  const reply = useReply();
  const remove = useDeletePost();
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const { Icon, tag, stripe } = SUBJECTS[post.category] ?? SUBJECTS.general;
  const latest = post.replies.at(-1);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    reply.mutate({ id: post.id, content }, { onSuccess: () => setContent("") });
  };

  const answer = (r: Post["replies"][number]) => (
    <div key={r.id} className="flex items-start gap-2">
      <Avatar name={r.author} small />
      <p className="min-w-0 break-words rounded-control rounded-tl-none bg-soil px-3 py-2 text-sm">
        <strong className="block">{r.author}</strong>
        {tr(r.content)}
      </p>
    </div>
  );

  const action = "flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 text-sm font-semibold transition hover:bg-leaf-50 active:bg-leaf-100 disabled:opacity-50";

  return (
    <motion.article layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`overflow-hidden rounded-panel border border-l-4 border-stone-300/70 bg-white ${stripe}`}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <Avatar name={post.author} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{post.author}</p>
            {post.location && (
              <p className="flex items-center gap-1 text-xs text-stone-600">
                <MapPin aria-hidden className="size-3.5 shrink-0 text-leaf-600" />
                <span className="truncate">{post.location}</span>
              </p>
            )}
            <time dateTime={post.createdAt} className="block text-xs text-stone-500">{timeAgo(post.createdAt, lang)}</time>
          </div>
          <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-tag px-2 py-1 text-xs font-bold ${tag}`}>
            <Icon aria-hidden className="size-3.5" /> {t(`community.${post.category}`)}
          </span>
        </div>
        {near && <p className="mt-3 inline-block rounded-tag bg-sun px-2 py-0.5 text-xs font-bold text-leaf-900">{t("community.nearBadge")}</p>}
        <p className="mt-3 whitespace-pre-wrap break-words text-[17px] leading-relaxed">{tr(post.content)}</p>
        {!open && latest && (
          <button type="button" onClick={() => setOpen(true)} className="mt-3 block w-full cursor-pointer text-left">
            {answer(latest)}
          </button>
        )}
      </div>

      <div className="flex divide-x divide-stone-200 border-t border-stone-200">
        <button type="button" className={`${action} ${post.likedByMe ? "text-rose-700" : "text-stone-700"}`} onClick={() => like.mutate(post.id)} disabled={like.isPending} aria-pressed={post.likedByMe} aria-label={`${t("community.like")}: ${post.likes}`}>
          <Heart aria-hidden className={`size-5 ${post.likedByMe ? "fill-current" : ""}`} /> {post.likes}
        </button>
        <button type="button" className={`${action} text-stone-700`} onClick={() => setOpen(!open)} aria-expanded={open}>
          <MessageCircle aria-hidden className="size-5" /> {t("community.replies")} {post.replies.length}
        </button>
        {post.mine && (
          <button type="button" className={`${action} max-w-16 text-red-700 hover:bg-red-50`} disabled={remove.isPending} aria-label={t("community.delete")} onClick={() => confirm(t("community.confirmDelete")) && remove.mutate(post.id)}>
            <Trash2 aria-hidden className="size-5" />
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-3 border-t border-stone-200 p-4">
              {post.replies.map(answer)}
              <form onSubmit={submit} className="flex gap-2 p-0.5">
                <input className="field min-w-0 flex-1" required maxLength={1000} aria-label={t("community.writeReply")} placeholder={t("community.writeReply")} value={content} onChange={(e) => setContent(e.target.value)} />
                <button className="btn min-h-12 w-14 shrink-0 px-0" disabled={reply.isPending} aria-label={t("community.reply")}>
                  <SendHorizontal aria-hidden className="size-5" />
                </button>
              </form>
              {reply.isError && <p role="alert" className="text-sm text-red-700">{t("common.error")}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
