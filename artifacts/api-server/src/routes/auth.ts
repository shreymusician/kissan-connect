import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { loginSchema, profileSchema, signupSchema, type User } from "@workspace/api-zod";
import type { Auth } from "../lib/auth";
import { rateLimit } from "../lib/rate-limit";
import type { Store, UserRecord } from "../lib/store";

const publicUser = ({ passwordHash, ...user }: UserRecord): User => user;

// Compared against when the number is unknown, so both failures take similar time.
const DUMMY_HASH = bcrypt.hashSync("no-such-user", 11);

export function authRouter(store: Store, auth: Auth) {
  const router = Router();
  const attempts = rateLimit(15, 10 * 60_000);

  router.post("/auth/signup", attempts, async (req, res) => {
    const body = signupSchema.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "invalid_input" });
    const { password, ...details } = body.data;
    const user = await store.createUser({
      ...details,
      id: randomUUID(),
      passwordHash: await bcrypt.hash(password, 11),
      village: "",
      district: "",
      state: "",
      crops: [],
      savedSchemes: [],
      createdAt: new Date().toISOString(),
    });
    if (!user) return void res.status(409).json({ error: "phone_taken" });
    auth.start(req, res, user.id);
    res.status(201).json(publicUser(user));
  });

  router.post("/auth/login", attempts, async (req, res) => {
    const body = loginSchema.safeParse(req.body);
    if (!body.success) return void res.status(401).json({ error: "wrong_credentials" });
    const user = await store.userByPhone(body.data.phone);
    const ok = await bcrypt.compare(body.data.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) return void res.status(401).json({ error: "wrong_credentials" });
    auth.start(req, res, user.id);
    res.json(publicUser(user));
  });

  router.post("/auth/logout", (req, res) => {
    auth.end(req, res);
    res.json({ ok: true });
  });

  router.get("/auth/me", auth.require, (req, res) => {
    res.json(publicUser(req.user!));
  });

  router.patch("/auth/me", auth.require, async (req, res) => {
    const body = profileSchema.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "invalid_input" });
    const user = await store.updateUser(req.user!.id, body.data);
    if (!user) return void res.status(404).json({ error: "not_found" });
    res.json(publicUser(user));
  });

  return router;
}
