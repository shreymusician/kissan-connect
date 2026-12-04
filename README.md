# 🌾 KisanConnect

**AI-powered agricultural advisory platform for Indian farmers**

Mandi prices, government schemes, the KisanMitra AI assistant, a community forum, agri news and weather, in 9 Indian languages.

## Run it on Windows

You need [Node.js](https://nodejs.org) 20.19 or newer and pnpm (`npm install -g pnpm`).

Double-click **`start.bat`**, or run:

```powershell
pnpm install
pnpm build
pnpm start
```

Open http://localhost:8080.

## Develop

```powershell
pnpm dev
```

The website runs on http://localhost:5173 and the API on http://localhost:8080.

```powershell
pnpm typecheck
pnpm test
```

## Settings

Copy `.env.example` to `.env`. Every setting is optional.

| Setting | Without it | With it |
|---|---|---|
| `OPENAI_API_KEY` | No AI chat, no AI translation, no Kannada speech | All three work (billed by OpenAI) |
| `DATAGOV_API_KEY` | Sample mandi prices, labelled as sample | Live prices from data.gov.in (no trend column data) |
| `MONGODB_URI` | Posts saved in `artifacts/api-server/.data/` | Posts saved in MongoDB |
| `VITE_AGRIGO_URL` | AgriGo page says the link is not set | Button opens your link (rebuild after changing) |

English, Hindi and Kannada are built in. Tamil, Telugu, Marathi, Bengali, Punjabi and Gujarati need the OpenAI key. News headlines and community posts also need it to be translated.

## Host it yourself

One Node process serves both the website and the API.

**On any server or Node host**

- Build command: `pnpm install --frozen-lockfile && pnpm build`
- Start command: `pnpm start`
- Set your settings as environment variables. `PORT` is respected.
- Behind a proxy or on a hosting platform, set `TRUST_PROXY=1`.
- Use MongoDB, or keep the data folder on a persistent disk. Otherwise posts can vanish on redeploy.

**With Docker**

```powershell
docker compose up -d --build
```

Posts are kept in a Docker volume.

**Before opening it to the public**

- Serve it over HTTPS. Browsers only allow location and microphone on HTTPS or localhost.
- Set a monthly spending limit in your OpenAI account. The built-in rate limit (`AI_RATE_LIMIT`) slows abuse but does not cap your bill.
- The community forum has no sign-in or moderation. Anyone can post.
- Never commit your `.env` file.

## Content to check

- Mandi prices without a data.gov.in key are invented examples.
- Community posts shipped with the app are samples.
- Scheme details and translations (Hindi, Kannada) should be checked against the official sites before real use.

## Layout

```
artifacts/kisan-connect   React + Vite + Tailwind website
artifacts/api-server      Express API
lib/api-zod               Shared types and validation
lib/api-client-react      React Query hooks
lib/api-spec              OpenAPI summary
```

## API

| Method | Endpoint |
|---|---|
| GET | `/api/healthz`, `/api/prices`, `/api/schemes`, `/api/news` |
| GET, POST | `/api/community/posts` |
| POST | `/api/community/posts/:id/like`, `/api/community/posts/:id/replies` |
| POST | `/api/ai/chat`, `/api/translate` |
| GET | `/api/tts` |

## License

MIT
