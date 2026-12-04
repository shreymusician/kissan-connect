import OpenAI from "openai";
import { env } from "../env";

export const openai = env.openaiKey ? new OpenAI({ apiKey: env.openaiKey }) : null;

export const LANGUAGE_NAMES: Record<string, string> = { en: "English", hi: "Hindi", kn: "Kannada" };
