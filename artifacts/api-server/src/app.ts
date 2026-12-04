import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { pinoHttp } from "pino-http";
import { env } from "./env";
import { logger } from "./lib/logger";
import { createAuth } from "./lib/auth";
import type { Store } from "./lib/store";
import { aiRouter } from "./routes/ai";
import { authRouter } from "./routes/auth";
import { communityRouter } from "./routes/community";
import { healthRouter } from "./routes/health";
import { newsRouter } from "./routes/news";
import { pincodeRouter } from "./routes/pincode";
import { pricesRouter } from "./routes/prices";
import { schemesRouter } from "./routes/schemes";
import { translateRouter } from "./routes/translate";
import { ttsRouter } from "./routes/tts";

export function createApp(store: Store, dataDir = env.dataDir) {
  const app = express();
  const auth = createAuth(store, dataDir);
  app.disable("x-powered-by");
  if (env.trustProxy) app.set("trust proxy", Number(env.trustProxy) || env.trustProxy);
  app.use(
    pinoHttp({
      logger,
      // Log method, path and status only: query strings can contain users' text.
      serializers: {
        req: (req) => ({ method: req.method, path: String(req.url).split("?")[0] }),
        res: (res) => ({ status: res.statusCode }),
      },
    }),
  );
  if (env.corsOrigin) app.use("/api", cors({ origin: env.corsOrigin.split(",") }));
  app.use(express.json({ limit: "200kb" }));

  app.use(
    "/api",
    healthRouter(store),
    pricesRouter,
    schemesRouter,
    pincodeRouter(),
    authRouter(store, auth),
    newsRouter,
    communityRouter(store, auth),
    aiRouter(store, auth),
    translateRouter(auth),
    ttsRouter(auth),
  );
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "not_found" });
  });

  // In production this server also serves the built website.
  const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../kisan-connect/dist");
  if (existsSync(path.join(web, "index.html"))) {
    app.use(express.static(web));
    app.use((req, res, next) => {
      if (req.method !== "GET") return next();
      res.sendFile("index.html", { root: web });
    });
  }

  const onError: ErrorRequestHandler = (err, req, res, _next) => {
    const status = typeof err.status === "number" ? err.status : 500;
    if (status >= 500) req.log.error({ message: err.message }, "request failed");
    if (res.headersSent) return void res.end();
    res.status(status).json({ error: status >= 500 ? "server_error" : "invalid_input" });
  };
  app.use(onError);
  return app;
}
