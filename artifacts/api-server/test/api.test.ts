import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

// Keep tests offline and free: blank out any real keys before the app loads.
process.env.OPENAI_API_KEY = " ";
process.env.DATAGOV_API_KEY = " ";
process.env.JWT_SECRET = " ";
process.env.PINCODE_API_URL = " ";
process.env.LOG_LEVEL = "silent";

// Set MONGODB_TEST_URI to run the same tests against a real MongoDB.
// Use a throwaway database: its collections are dropped afterwards.
const mongoUri = process.env.MONGODB_TEST_URI;

let base = "";
let dir = "";
let shutdown = async () => {};

before(async () => {
  const { createApp } = await import("../src/app");
  const { fileStore, mongoStore } = await import("../src/lib/store");
  dir = await mkdtemp(path.join(os.tmpdir(), "kisan-test-"));
  const store = mongoUri ? await mongoStore(mongoUri) : await fileStore(dir);
  const server = createApp(store, dir).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  shutdown = async () => {
    server.close();
    if (mongoUri) {
      const mongoose = (await import("mongoose")).default;
      const db = await mongoose.createConnection(mongoUri).asPromise();
      for (const name of ["users", "posts", "chats"]) await db.collection(name).drop().catch(() => {});
      await db.close();
    }
    await store.close();
  };
});

after(async () => {
  await shutdown();
  await rm(dir, { recursive: true, force: true });
});

const call = (method: string, url: string, body?: unknown, cookie?: string) =>
  fetch(base + url, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

// Throwaway test values.
const farmer = (phone: string) => ({
  name: "Test Farmer",
  phone,
  password: "test-pass-123",
  gender: "female",
  dob: "1990-05-17",
  pincode: "571401",
  state: "Karnataka",
  district: "Mandya",
  education: "degree",
  hasFarm: true,
  farmSize: 2.5,
  crops: ["Ragi"],
});

async function signUp(phone: string) {
  const res = await call("POST", "/auth/signup", farmer(phone));
  assert.equal(res.status, 201);
  return res.headers.get("set-cookie")!.split(";")[0]!;
}

test("public data", async () => {
  const prices: any = await (await call("GET", "/prices?category=spices&crop=cumin")).json();
  assert.deepEqual(prices.items.map((p: any) => p.crop), ["Cumin"]);
  const schemes: any = await (await call("GET", "/schemes")).json();
  for (const s of schemes)
    for (const field of ["name", "description", "benefit", "eligibility", "howToApply"])
      for (const lang of ["en", "hi", "kn"]) assert.ok(s[field][lang], `${s.id}.${field}.${lang}`);
});

test("private routes need a session", async () => {
  for (const [method, url] of [["GET", "/auth/me"], ["GET", "/community/posts"], ["GET", "/ai/history"], ["POST", "/ai/chat"], ["POST", "/translate"], ["GET", "/tts?text=hi"]])
    assert.equal((await call(method!, url!, method === "POST" ? {} : undefined)).status, 401, url);
  assert.equal((await call("GET", "/auth/me", undefined, "kc_session=forged")).status, 401);
});

test("sign up, log in and update the profile", async () => {
  const created = await call("POST", "/auth/signup", { ...farmer("+91 98765 00001") });
  assert.equal(created.status, 201);
  const header = created.headers.get("set-cookie")!;
  assert.match(header, /HttpOnly/);
  const user: any = await created.json();
  assert.equal(user.phone, "9876500001");
  assert.equal(user.passwordHash, undefined);

  assert.equal((await call("POST", "/auth/signup", farmer("9876500001"))).status, 409);
  assert.equal((await call("POST", "/auth/signup", farmer("12345"))).status, 400);
  assert.equal((await call("POST", "/auth/login", { phone: "9876500001", password: "wrong-pass" })).status, 401);
  assert.equal((await call("POST", "/auth/login", { phone: "9876500001", password: "test-pass-123" })).status, 200);

  const cookie = header.split(";")[0]!;
  const updated: any = await (await call("PATCH", "/auth/me", { district: "Mandya", crops: ["Tomato"], phone: "9999999999" }, cookie)).json();
  assert.equal(updated.district, "Mandya");
  assert.deepEqual(updated.crops, ["Tomato"]);
  assert.equal(updated.phone, "9876500001");
});

test("sign-up checks the personal and farm details", async () => {
  for (const wrong of [{ dob: "2001-02-30" }, { pincode: "012345" }, { farmSize: null }, { crops: [] }, { gender: "" }])
    assert.equal((await call("POST", "/auth/signup", { ...farmer("9876500009"), ...wrong })).status, 400, JSON.stringify(wrong));

  // Without a farm, size and crops are not needed, and stray values are dropped.
  const res = await call("POST", "/auth/signup", { ...farmer("9876500010"), hasFarm: false, farmSize: 9 });
  assert.equal(res.status, 201);
  const user: any = await res.json();
  assert.deepEqual([user.hasFarm, user.farmSize, user.crops, user.district], [false, null, [], "Mandya"]);
});

test("pincodes and regional crops", async () => {
  assert.deepEqual(await (await call("GET", "/pincode/571401")).json(), {
    pincode: "571401",
    state: "Karnataka",
    district: "",
    source: "offline",
  });
  assert.equal((await call("GET", "/pincode/12ab")).status, 400);
  assert.equal((await call("GET", "/pincode/999999")).status, 404);

  const { canonicalState, cropsFor, CROP_NAMES, STATE_NAMES, stateFromPincode } = await import("@workspace/api-zod");
  assert.deepEqual(["110001", "403001", "500001", "682001", "834001"].map(stateFromPincode), ["Delhi", "Goa", "Telangana", "Kerala", "Jharkhand"]);
  assert.equal(canonicalState("Jammu & Kashmir"), "Jammu and Kashmir");
  assert.equal(cropsFor("Karnataka", "Kodagu")[0], "Coffee");
  assert.ok(cropsFor("Punjab").includes("Wheat"));
  assert.ok(cropsFor("").length > 0);
  // Every crop offered anywhere must be a known one, so it has translations.
  for (const state of STATE_NAMES) for (const crop of cropsFor(state)) assert.ok(CROP_NAMES.includes(crop), `${state}: ${crop}`);
});

test("community posts belong to their authors", async () => {
  const a = await signUp("9876500002");
  const b = await signUp("9876500003");
  const post: any = await (await call("POST", "/community/posts", { category: "market", content: "hello" }, a)).json();
  assert.equal(post.mine, true);
  const liked: any = await (await call("POST", `/community/posts/${post.id}/like`, {}, b)).json();
  assert.deepEqual([liked.likes, liked.likedByMe, liked.mine], [1, true, false]);
  assert.equal(liked.likedBy, undefined);
  const unliked: any = await (await call("POST", `/community/posts/${post.id}/like`, {}, b)).json();
  assert.equal(unliked.likes, 0);
  const replied: any = await (await call("POST", `/community/posts/${post.id}/replies`, { content: "hi" }, b)).json();
  assert.equal(replied.replies.length, 1);
  assert.equal((await call("DELETE", `/community/posts/${post.id}`, undefined, b)).status, 404);
  assert.equal((await call("DELETE", `/community/posts/${post.id}`, undefined, a)).status, 200);
});

test("AI features degrade cleanly without a key", async () => {
  const cookie = await signUp("9876500004");
  assert.equal((await call("POST", "/ai/chat", { message: "hi" }, cookie)).status, 503);
  assert.deepEqual(await (await call("GET", "/ai/history", undefined, cookie)).json(), []);
  assert.deepEqual(await (await call("POST", "/translate", { target: "hi", texts: ["Home"] }, cookie)).json(), {
    translations: ["Home"],
    translated: false,
  });
  assert.equal((await call("POST", "/translate", { target: "ta", texts: ["Home"] }, cookie)).status, 400);
});

test("news feed parsing", async () => {
  const { parseFeed } = await import("../src/routes/news");
  const [item] = parseFeed(
    `<rss><channel><item><title>Monsoon update - Example Daily</title><link>https://example.com/a</link><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`,
    "Google News",
  );
  assert.deepEqual([item!.title, item!.source, item!.category], ["Monsoon update", "Example Daily", "weather"]);
});

test("crop categories", async () => {
  const { categorise } = await import("../src/routes/prices");
  assert.equal(categorise("Bengal Gram(Gram)(Whole)"), "pulses");
  assert.equal(categorise("Green Chilli"), "vegetables");
  assert.equal(categorise("Dry Chillies"), "spices");
  assert.equal(categorise("Wheat"), "grains");
});
