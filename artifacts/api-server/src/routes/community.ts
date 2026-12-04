import { randomUUID } from "node:crypto";
import { Router } from "express";
import { newPostSchema, newReplySchema, type Post } from "@workspace/api-zod";
import type { Auth } from "../lib/auth";
import { rateLimit } from "../lib/rate-limit";
import type { PostRecord, Store } from "../lib/store";

/** Hides who liked what: each visitor only learns about their own likes and posts. */
const view = ({ likedBy, baseLikes, userId, ...post }: PostRecord, viewer: string): Post => ({
  ...(post as Omit<Post, "likes" | "likedByMe" | "mine">),
  likes: baseLikes + likedBy.length,
  likedByMe: likedBy.includes(viewer),
  mine: userId === viewer,
});

export function communityRouter(store: Store, auth: Auth) {
  const router = Router();
  const writes = rateLimit(40);
  router.use("/community", auth.require);

  router.get("/community/posts", async (req, res) => {
    res.json((await store.listPosts()).map((p) => view(p, req.user!.id)));
  });

  router.post("/community/posts", writes, async (req, res) => {
    const body = newPostSchema.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "invalid_input" });
    const user = req.user!;
    const post = await store.createPost({
      ...body.data,
      id: randomUUID(),
      userId: user.id,
      author: user.name,
      location: [user.village, user.district].filter(Boolean).join(", "),
      likedBy: [],
      baseLikes: 0,
      replies: [],
      createdAt: new Date().toISOString(),
    });
    res.status(201).json(view(post, user.id));
  });

  router.post("/community/posts/:id/like", writes, async (req, res) => {
    const post = await store.toggleLike(String(req.params.id), req.user!.id);
    if (!post) return void res.status(404).json({ error: "not_found" });
    res.json(view(post, req.user!.id));
  });

  router.post("/community/posts/:id/replies", writes, async (req, res) => {
    const body = newReplySchema.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "invalid_input" });
    const post = await store.addReply(String(req.params.id), {
      id: randomUUID(),
      author: req.user!.name,
      content: body.data.content,
      createdAt: new Date().toISOString(),
    });
    if (!post) return void res.status(404).json({ error: "not_found" });
    res.status(201).json(view(post, req.user!.id));
  });

  router.delete("/community/posts/:id", writes, async (req, res) => {
    if (!(await store.deletePost(String(req.params.id), req.user!.id)))
      return void res.status(404).json({ error: "not_found" });
    res.json({ ok: true });
  });

  return router;
}
