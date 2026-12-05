import { z } from "zod";

export * from "./regions";

export const LANGUAGES = ["en", "hi", "kn"] as const;
export const languageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof languageSchema>;

export const PRICE_CATEGORIES = ["fruits", "vegetables", "grains", "pulses", "spices", "oilseeds", "other"] as const;
export type PriceCategory = (typeof PRICE_CATEGORIES)[number];
export type Trend = "rising" | "falling" | "stable";

export interface Price {
  id: string;
  crop: string;
  /** "" or absent when the source gives nothing beyond the crop */
  variety?: string;
  category: PriceCategory;
  state: string;
  /** Absent for sample data */
  district?: string;
  market: string;
  /** Rupees per quintal */
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  /** null when the source does not report a trend */
  trend: Trend | null;
  date: string;
}

export interface PricesResponse {
  source: "live" | "sample";
  states: string[];
  /** Districts with prices in the chosen state; empty until one is chosen. */
  districts: string[];
  /** Every crop on sale under the state and category filters. */
  crops: string[];
  /** How many rows matched; items may hold only the first of them. */
  total: number;
  items: Price[];
}

export interface NearbyPrice {
  crop: string;
  /** null when no market within reach reported the crop */
  price: Price | null;
  /** Straight-line distance to the market's town, when it can be told */
  km: number | null;
  /** Approximate [latitude, longitude] of the market's town, when it is known */
  at: [number, number] | null;
}

export interface NearbyPricesResponse {
  source: "live" | "sample";
  /** One entry for each crop asked for, in the order asked */
  items: NearbyPrice[];
  /** Where distances were measured from; null when that could not be placed */
  from: [number, number] | null;
}

/** One spot on the map: a whole state, or a town with its mandis. */
export interface PriceSpot {
  /** Approximate [latitude, longitude] */
  at: [number, number];
  state: string;
  /** The market's name; the district's when several share the spot; "" for a whole state */
  place: string;
  /** How many markets the spot stands for */
  markets: number;
  /** Lowest and highest usual price of each crop there; only the first few crops */
  rows: { crop: string; low: number; high: number }[];
  /** Crops there beyond those listed */
  more: number;
}

export interface PriceMapResponse {
  source: "live" | "sample";
  /** "state" until a state is chosen, then "market" */
  level: "state" | "market";
  spots: PriceSpot[];
  /** Matching markets whose position is not known */
  unplaced: number;
}

export type LocalizedText = { en: string; hi: string; kn: string };

export interface Scheme {
  id: string;
  level: "central" | "state";
  state?: string;
  url: string;
  name: LocalizedText;
  description: LocalizedText;
  benefit: LocalizedText;
  eligibility: LocalizedText;
  howToApply: LocalizedText;
  /** The one thing worth reading first, and the equal parts it is paid in, if it is */
  highlight: { figure: LocalizedText; caption: LocalizedText; split?: string[] };
}

export const POST_CATEGORIES = ["general", "crop-disease", "weather", "market", "livestock"] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

export const newPostSchema = z.object({
  category: z.enum(POST_CATEGORIES),
  content: z.string().trim().min(1).max(2000),
});
export type NewPost = z.infer<typeof newPostSchema>;

export const newReplySchema = z.object({ content: z.string().trim().min(1).max(1000) });
export type NewReply = z.infer<typeof newReplySchema>;

export interface Reply {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface Post {
  id: string;
  author: string;
  location: string;
  category: PostCategory;
  content: string;
  likes: number;
  likedByMe: boolean;
  mine: boolean;
  replies: Reply[];
  createdAt: string;
}

/** Indian mobile number: ten digits starting 6-9, with an optional +91 prefix. */
export const phoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/));

export const GENDERS = ["male", "female"] as const;
export type Gender = (typeof GENDERS)[number];
export const EDUCATION = ["schooling", "preuniversity", "degree"] as const;
export type Education = (typeof EDUCATION)[number];

export const AGE_LIMITS = { min: 10, max: 110 };

/** A real calendar date, written YYYY-MM-DD, for someone within the age limits. */
export const dobSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const date = new Date(`${v}T00:00:00Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== v) return false;
    const age = (Date.now() - date.getTime()) / (365.2425 * 24 * 60 * 60 * 1000);
    return age >= AGE_LIMITS.min && age <= AGE_LIMITS.max;
  });

export const pincodeSchema = z.string().trim().regex(/^[1-9]\d{5}$/);

/** Acres. */
export const farmSizeSchema = z.number().positive().max(10_000);

export interface PincodeInfo {
  pincode: string;
  state: string;
  /** "" when only the state could be worked out */
  district: string;
  source: "postal" | "offline";
}

const list = z.array(z.string().trim().min(1).max(60)).max(40);
const place = z.string().trim().min(1).max(60);

export const signupSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    phone: phoneSchema,
    password: z.string().min(8).max(72),
    language: languageSchema.default("en"),
    gender: z.enum(GENDERS),
    dob: dobSchema,
    pincode: pincodeSchema,
    state: place,
    district: place,
    education: z.enum(EDUCATION),
    hasFarm: z.boolean(),
    farmSize: farmSizeSchema.nullable().default(null),
    crops: list.default([]),
  })
  .superRefine((v, context) => {
    if (!v.hasFarm) return;
    if (v.farmSize === null) context.addIssue({ code: "custom", path: ["farmSize"], message: "required" });
    if (!v.crops.length) context.addIssue({ code: "custom", path: ["crops"], message: "required" });
  })
  // Farm details mean nothing without a farm.
  .transform((v) => (v.hasFarm ? v : { ...v, farmSize: null, crops: [] }));
export type Signup = z.input<typeof signupSchema>;

export const loginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(1).max(72),
  /** false signs the visitor out when the browser is closed. */
  remember: z.boolean().default(true),
});
export type Login = z.input<typeof loginSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(8).max(72),
});
export type ChangePassword = z.input<typeof changePasswordSchema>;

export const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    village: z.string().trim().max(60),
    district: z.string().trim().max(60),
    state: z.string().trim().max(60),
    language: languageSchema,
    gender: z.enum(GENDERS),
    dob: dobSchema,
    pincode: pincodeSchema,
    education: z.enum(EDUCATION),
    hasFarm: z.boolean(),
    farmSize: farmSizeSchema.nullable(),
    crops: list,
    savedSchemes: list,
  })
  .partial();
export type ProfileUpdate = z.infer<typeof profileSchema>;

export interface User {
  id: string;
  name: string;
  phone: string;
  village: string;
  district: string;
  state: string;
  /** The personal details are empty for accounts made before sign-up asked for them. */
  gender: Gender | "";
  dob: string;
  pincode: string;
  education: Education | "";
  hasFarm: boolean | null;
  farmSize: number | null;
  language: Language;
  crops: string[];
  savedSchemes: string[];
  createdAt: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export const NEWS_CATEGORIES = ["policy", "market", "weather", "technology", "crop", "water"] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

/** How close to the farmer a story is. */
export type NewsArea = "district" | "state" | "india";

export interface NewsItem {
  area: NewsArea;
  /** Address of the article's picture, when its feed gives one */
  image?: string;
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: NewsCategory;
  publishedAt: string;
}

export const chatSchema = z.object({
  language: languageSchema.default("en"),
  message: z.string().trim().min(1).max(4000),
});
export type ChatRequest = z.input<typeof chatSchema>;

export const translateSchema = z.object({
  target: languageSchema,
  texts: z.array(z.string().max(2000)).min(1).max(60),
});

export interface TranslateResponse {
  translations: string[];
  /** false when the server could not translate and returned the originals */
  translated: boolean;
}

export const ttsSchema = z.object({
  text: z.string().trim().min(1).max(1500),
  lang: languageSchema.default("kn"),
});

export interface Health {
  status: "ok";
  ai: boolean;
  database: "mongodb" | "file";
  livePrices: boolean;
}
