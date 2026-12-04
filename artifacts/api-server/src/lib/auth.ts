import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";
import type { Store, UserRecord } from "./store";

const COOKIE = "kc_session";
const MAX_AGE = 30 * 24 * 60 * 60;

declare global {
  namespace Express {
    interface Request {
      user?: UserRecord;
    }
  }
}

/** Uses JWT_SECRET, or creates one once and keeps it in the data folder. */
function loadSecret(dir: string): string {
  if (env.jwtSecret) return env.jwtSecret;
  const file = path.join(dir, "jwt-secret");
  mkdirSync(dir, { recursive: true });
  try {
    writeFileSync(file, randomBytes(48).toString("hex"), { flag: "wx", mode: 0o600 });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
  }
  return readFileSync(file, "utf8").trim();
}

export function createAuth(store: Store, dataDir: string) {
  const secret = loadSecret(dataDir);
  const cookieOptions = (req: Request) => ({ httpOnly: true, sameSite: "lax" as const, secure: req.secure, path: "/" });

  return {
    start(req: Request, res: Response, userId: string) {
      const token = jwt.sign({ sub: userId }, secret, { expiresIn: MAX_AGE });
      res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: MAX_AGE * 1000 });
    },
    end(req: Request, res: Response) {
      res.clearCookie(COOKIE, cookieOptions(req));
    },
    /** Sets req.user when the visitor has a valid session. */
    require: (async (req, res, next) => {
      const token = req.headers.cookie
        ?.split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${COOKIE}=`))
        ?.slice(COOKIE.length + 1);
      let userId: string | undefined;
      try {
        if (token) userId = (jwt.verify(token, secret, { algorithms: ["HS256"] }) as jwt.JwtPayload).sub;
      } catch {
        userId = undefined;
      }
      const user = userId ? await store.userById(userId) : null;
      if (!user) return void res.status(401).json({ error: "not_signed_in" });
      req.user = user;
      next();
    }) satisfies RequestHandler,
  };
}

export type Auth = ReturnType<typeof createAuth>;
