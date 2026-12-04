import { Router } from "express";
import { canonicalState, pincodeSchema, stateFromPincode, type PincodeInfo } from "@workspace/api-zod";
import { env } from "../env";
import { logger } from "../lib/logger";
import { rateLimit } from "../lib/rate-limit";

interface PostalReply {
  Status: string;
  PostOffice: { District: string; State: string }[] | null;
}

/** null means the postal directory knows of no such pincode; throws when it cannot be asked. */
async function askDirectory(pincode: string): Promise<PincodeInfo | null> {
  const res = await fetch(`${env.pincodeApi}/${pincode}`, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`pincode service answered ${res.status}`);
  const [reply] = (await res.json()) as PostalReply[];
  const office = reply?.PostOffice?.[0];
  if (!office) {
    if (reply?.Status === "Error" || reply?.Status === "404") return null;
    throw new Error("unexpected reply from pincode service");
  }
  const state = canonicalState(office.State) || stateFromPincode(pincode);
  return { pincode, state, district: office.District.trim(), source: "postal" };
}

export function pincodeRouter() {
  const router = Router();
  const known = new Map<string, PincodeInfo>();

  // Open to visitors, because sign-up needs it.
  router.get("/pincode/:pincode", rateLimit(40), async (req, res) => {
    const parsed = pincodeSchema.safeParse(req.params.pincode);
    if (!parsed.success) return void res.status(400).json({ error: "invalid_input" });
    const pincode = parsed.data;
    const cached = known.get(pincode);
    if (cached) return void res.json(cached);

    if (env.pincodeApi) {
      try {
        const found = await askDirectory(pincode);
        if (!found) return void res.status(404).json({ error: "unknown_pincode" });
        if (known.size > 5000) known.clear();
        known.set(pincode, found);
        return void res.json(found);
      } catch (err) {
        logger.warn({ message: (err as Error).message }, "pincode lookup unavailable");
      }
    }

    // Offline: the state can still be read from the number.
    const state = stateFromPincode(pincode);
    if (!state) return void res.status(404).json({ error: "unknown_pincode" });
    res.json({ pincode, state, district: "", source: "offline" } satisfies PincodeInfo);
  });

  return router;
}
