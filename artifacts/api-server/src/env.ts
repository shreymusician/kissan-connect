import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

// Both src/ and dist/ sit directly inside the api-server folder, so paths resolve
// the same way no matter which folder the server is started from.
const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Load the nearest .env, walking up from the server folder to the project root.
let dir = packageDir;
for (let i = 0; i < 4; i++) {
  const file = path.join(dir, ".env");
  if (existsSync(file)) {
    dotenv.config({ path: file, quiet: true });
    break;
  }
  dir = path.dirname(dir);
}

const value = (name: string) => process.env[name]?.trim() || undefined;

export const env = {
  port: Number(value("PORT") ?? 8080),
  openaiKey: value("OPENAI_API_KEY"),
  chatModel: value("OPENAI_CHAT_MODEL") ?? "gpt-4o",
  translateModel: value("OPENAI_TRANSLATE_MODEL") ?? "gpt-4o-mini",
  ttsModel: value("OPENAI_TTS_MODEL") ?? "tts-1",
  mongoUri: value("MONGODB_URI"),
  dataGovKey: value("DATAGOV_API_KEY"),
  // Set but blank means: never call out, work from the number alone.
  pincodeApi: (process.env.PINCODE_API_URL ?? "https://api.postalpincode.in/pincode").trim(),
  dataDir: path.resolve(packageDir, value("DATA_DIR") ?? ".data"),
  jwtSecret: value("JWT_SECRET"),
  corsOrigin: value("CORS_ORIGIN"),
  trustProxy: value("TRUST_PROXY"),
  aiRateLimit: Number(value("AI_RATE_LIMIT") ?? 30),
};
