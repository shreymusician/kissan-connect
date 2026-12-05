import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import type { Server } from "node:http";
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
let startServer: () => Promise<{ server: Server; base: string }>;

before(async () => {
  const { createApp } = await import("../src/app");
  const { fileStore, mongoStore } = await import("../src/lib/store");
  dir = await mkdtemp(path.join(os.tmpdir(), "kisan-test-"));
  const store = mongoUri ? await mongoStore(mongoUri) : await fileStore(dir);
  startServer = async () => {
    const server = createApp(store, dir).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    return { server, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}/api` };
  };
  const main = await startServer();
  const server = main.server;
  base = main.base;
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
  for (const s of schemes) {
    for (const field of ["name", "description", "benefit", "eligibility", "howToApply"])
      for (const lang of ["en", "hi", "kn"]) assert.ok(s[field][lang], `${s.id}.${field}.${lang}`);
    for (const lang of ["en", "hi", "kn"]) assert.ok(s.highlight.figure[lang] && s.highlight.caption[lang], `${s.id}.highlight.${lang}`);
  }
});

test("price filters", async () => {
  const get = async (query: string): Promise<any> => (await call("GET", `/prices?${query}`)).json();
  const wheat = await get("only=Wheat&prefer=Madhya%20Pradesh&limit=1");
  assert.deepEqual([wheat.total, wheat.items.length, wheat.items[0].state], [2, 1, "Madhya Pradesh"]);
  assert.ok(wheat.crops.includes("Ragi"));
  assert.equal((await get("only=")).total, 0);
  // Sample rows carry no district, so choosing one leaves nothing.
  assert.deepEqual([(await get("state=Karnataka&in=Mandya")).total, wheat.districts], [0, []]);
});

test("feed records are matched to the app's names", async () => {
  const { toPrice } = await import("../src/routes/prices");
  const row = toPrice({ state: "Keralam", market: "M", commodity: "Red gram/Arhar/Tur(whole)", variety: "Local", min_price: "1", max_price: "3", modal_price: "2", arrival_date: "04/12/2026" }, 0);
  assert.deepEqual([row.crop, row.state, row.category, row.variety, row.modalPrice], ["Tur (Arhar)", "Kerala", "pulses", "Local", 2]);
  assert.deepEqual([toPrice({ commodity: "Onion", variety: "Onion" }, 1).variety, toPrice({ commodity: "Lentil(Masur)(Whole)" }, 2).category], ["", "pulses"]);
});

test("the farmer's own district comes first", async () => {
  const { nearestFirst, toPrice } = await import("../src/routes/prices");
  const rows = [
    ["Punjab", "Mandya", "a"],
    ["Karnataka", "Dharwad", "b"],
    ["Karnataka", "Chikkamagaluru", "c"],
    ["Karnataka", "Mandya", "d"],
  ].map(([state, district, market], i) => toPrice({ state, district, market, commodity: "Ragi" }, i));
  const order = (state: string, district: string) => nearestFirst(rows, state, district).map((p) => p.market).join("");
  assert.equal(order("Karnataka", "Mandya"), "dbca");
  // Postal and market spellings of a district count as the same place.
  assert.equal(order("Karnataka", "Chickmagalur"), "cbda");
  assert.equal(order("Karnataka", ""), "bcda");
});

test("each crop is priced at the nearest mandi", async () => {
  const { nearestMarkets, toPrice } = await import("../src/routes/prices");
  const rows = [
    ["Karnataka", "Bengaluru", "Binny Mill (FF&V) Bengaluru APMC", "Ragi"],
    ["Karnataka", "Chikkamagaluru", "Kadur APMC", "Ragi"],
    ["Karnataka", "Shivamogga", "APMC THIRTHAHALLI", "Arecanut"],
    ["Kerala", "Wayanad", "Pulpally Market", "Coffee"],
    ["Punjab", "Patiala", "Patiala APMC", "Apple"],
  ].map(([state, district, market, commodity], i) => toPrice({ state, district, market, commodity, modal_price: 1 }, i));
  const crops = ["Ragi", "Arecanut", "Coffee", "Apple", "Tea"];
  const nearest = (...from: Parameters<typeof nearestMarkets> extends [any, any, ...infer R] ? R : never) =>
    nearestMarkets(rows, crops, ...from).map((n) => n.price?.market ?? null);
  // From Chikkamagaluru town, whatever the profile says; a mandi far out of reach is not offered.
  assert.deepEqual(nearest("Karnataka", "Mandya", [13.32, 75.77]), ["Kadur APMC", "APMC THIRTHAHALLI", "Pulpally Market", null, null]);
  // The market's town comes along, for drawing it on a map.
  assert.deepEqual(nearestMarkets(rows, ["Ragi", "Tea"], "Karnataka", "Mandya", [13.32, 75.77]).map((n) => n.at), [[13.55, 76.01], null]);
  // Without a position the district stands in for it, in whichever spelling.
  assert.equal(nearest("Karnataka", "Bangalore", null)[0], "Binny Mill (FF&V) Bengaluru APMC");
  assert.ok(nearestMarkets(rows, ["Ragi"], "Karnataka", "Chickmagalur", null)[0]!.km! < 50);
  // Somewhere the list does not cover: the profile's state decides, with no distance.
  assert.deepEqual(nearestMarkets(rows, ["Apple"], "Punjab", "Patiala", [30.34, 76.39]).map((n) => [n.price?.state, n.km]), [["Punjab", null]]);

  const sample: any = await (await call("GET", "/prices/nearby?only=Ragi%7CTea&state=Karnataka&district=Mandya&lat=12.52&lon=76.9")).json();
  assert.deepEqual(sample.items.map((n: any) => [n.crop, n.price?.market ?? null]), [["Ragi", "Tumakuru"], ["Tea", null]]);
});

test("the map's spots follow the filters", async () => {
  const { priceSpots, toPrice } = await import("../src/routes/prices");
  const rows = [
    ["Karnataka", "Chikkamagaluru", "Kadur APMC", "Ragi", 30],
    ["Karnataka", "Chikkamagaluru", "Kadur APMC", "Onion", 20],
    ["Karnataka", "Bengaluru", "Binny Mill (FF&V) Bengaluru APMC", "Onion", 40],
    ["Punjab", "Patiala", "Patiala APMC", "Onion", 10],
    ["Punjab", "Nowhere", "Nowhere APMC", "Onion", 15],
  ].map(([state, district, market, commodity, modal_price], i) => toPrice({ state, district, market, commodity, modal_price }, i));
  const find = (state: string, district: string): [number, number] | null => (district === "Patiala" ? [30.34, 76.39] : null);
  // The whole country: one spot a state, the farmer's own crops listed first.
  const country = priceSpots(rows, "state", ["Ragi"], find);
  assert.deepEqual(country.spots.map((s) => [s.state, s.place, s.markets, s.rows.map((r) => [r.crop, r.low, r.high])]), [
    ["Karnataka", "", 2, [["Ragi", 30, 30], ["Onion", 20, 40]]],
    ["Punjab", "", 2, [["Onion", 10, 15]]],
  ]);
  // Within states: one spot a town; what cannot be placed is counted.
  const towns = priceSpots(rows, "market", [], find);
  assert.deepEqual([towns.spots.map((s) => s.place).sort(), towns.unplaced], [["Binny Mill (FF&V) Bengaluru APMC", "Kadur APMC", "Patiala APMC"], 1]);

  const sample: any = await (await call("GET", "/prices/map?only=Wheat")).json();
  assert.equal(sample.level, "state");
  assert.ok(sample.spots.length > 0 && sample.spots.every((s: any) => s.rows.every((r: any) => r.crop === "Wheat")));
  assert.deepEqual((await (await call("GET", "/prices/map?only=")).json() as any).spots, []);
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
  const login = await call("POST", "/auth/login", { phone: "9876500001", password: "test-pass-123" });
  assert.equal(login.status, 200);
  assert.match(login.headers.get("set-cookie")!, /Max-Age=2592000/);
  // Without "remember me" the cookie has no lifetime, so it goes when the browser closes.
  const brief = await call("POST", "/auth/login", { phone: "9876500001", password: "test-pass-123", remember: false });
  assert.doesNotMatch(brief.headers.get("set-cookie")!, /Max-Age|Expires/);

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

test("changing the password ends other sessions", async () => {
  const shared = base;
  // A server of its own, so these sign-ins do not use up the other tests' rate limit.
  const own = await startServer();
  base = own.base;
  const here = await signUp("9876500020");
  const elsewhere = (await call("POST", "/auth/login", { phone: "9876500020", password: "test-pass-123" })).headers.get("set-cookie")!.split(";")[0]!;
  const change = (body: unknown, cookie?: string) => call("POST", "/auth/password", body, cookie);
  const good = { currentPassword: "test-pass-123", newPassword: "test-pass-456" };

  assert.equal((await change(good)).status, 401);
  assert.equal((await change({ ...good, newPassword: "short" }, here)).status, 400);
  const wrong = await change({ ...good, currentPassword: "not-it-at-all" }, here);
  assert.deepEqual([wrong.status, ((await wrong.json()) as any).error], [400, "wrong_password"]);

  const done = await change(good, here);
  assert.equal(done.status, 200);
  const renewed = done.headers.get("set-cookie")!;
  assert.match(renewed, /Max-Age=2592000/);
  assert.equal((await call("GET", "/auth/me", undefined, here)).status, 401);
  assert.equal((await call("GET", "/auth/me", undefined, elsewhere)).status, 401);
  const me: any = await (await call("GET", "/auth/me", undefined, renewed.split(";")[0])).json();
  assert.deepEqual([me.phone, me.passwordHash, me.sessionVersion], ["9876500020", undefined, undefined]);

  assert.equal((await call("POST", "/auth/login", { phone: "9876500020", password: "test-pass-123" })).status, 401);
  const brief = await call("POST", "/auth/login", { phone: "9876500020", password: "test-pass-456", remember: false });
  assert.equal(brief.status, 200);
  const again = await change({ currentPassword: "test-pass-456", newPassword: "test-pass-789" }, brief.headers.get("set-cookie")!.split(";")[0]);
  assert.doesNotMatch(again.headers.get("set-cookie")!, /Max-Age|Expires/);
  own.server.close();
  base = shared;
});

test("local news carries its picture and the article's own address", async () => {
  const { parseFeed } = await import("../src/routes/news");
  const [item] = parseFeed(
    `<rss xmlns:News="x"><channel><item><title>Mandya farmers await canal water</title><link>http://www.bing.com/news/apiclick.aspx?url=https%3a%2f%2fexample.com%2fstory&amp;c=1</link><description>Paddy growers</description><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate><News:Source>Example Daily</News:Source><News:Image>http://www.bing.com/th?id=A&amp;pid=News</News:Image></item></channel></rss>`,
    "Bing",
    "district",
  );
  assert.deepEqual([item!.url, item!.source, item!.area], ["https://example.com/story", "Example Daily", "district"]);
  assert.equal(item!.image, "https://www.bing.com/th?id=A&pid=News&w=640&h=360&c=14");
});
