import { Router } from "express";
import type { Health } from "@workspace/api-zod";
import { env } from "../env";
import type { Store } from "../lib/store";

export const healthRouter = (store: Store) =>
  Router().get("/healthz", (_req, res) => {
    const body: Health = {
      status: "ok",
      ai: Boolean(env.openaiKey),
      database: store.kind,
      livePrices: Boolean(env.dataGovKey),
    };
    res.json(body);
  });
