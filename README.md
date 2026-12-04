# KisanConnect

**A farming companion for Indian farmers, built on the MERN stack (MongoDB, Express, React, Node)**

Mandi prices, weather and farm tips, government schemes, the KisanMitra AI assistant, a farmer community and agri news, in **English, हिन्दी and ಕನ್ನಡ**.

## What is inside

- A landing page with an animated 3D farm scene that walks through the product as you scroll
- Sign up and log in with a mobile number and password
- A personal dashboard based on your district and crops: weather, farm tips, crop prices, saved schemes, news
- Follow crops, save schemes, post and reply in the community
- KisanMitra AI chat with saved history (needs an OpenAI key)
- Layouts for desktop and phone

## Run it on Windows

You need [Node.js](https://nodejs.org) 20.19 or newer and pnpm (`npm install -g pnpm`).

Double-click **`start.bat`**, or open a terminal **in the project folder** and run:

```powershell
pnpm install
```

```powershell
pnpm build
```

```powershell
pnpm start
```

Open http://localhost:8080 and create an account.

## Database

The app picks its storage when it starts, and prints which one it is using.

| `MONGODB_URI` | Storage |
|---|---|
| Set | MongoDB (use this for anything real) |
| Empty | Demo mode: one JSON file in `artifacts/api-server/.data/`. Single server only |

**MongoDB Atlas (hosted, has a free tier):** create a cluster and a database user, allow your server's IP address, then copy the connection string into `.env`:

```
MONGODB_URI=mongodb+srv://USER:PASSWORD@YOUR-CLUSTER.mongodb.net/kisanconnect
```

**MongoDB on your own computer:** install [MongoDB Community Server](https://www.mongodb.com/try/download/community), then:

```
MONGODB_URI=mongodb://127.0.0.1:27017/kisanconnect
```

Accounts created in demo mode are not copied into MongoDB.

To run the tests against MongoDB, set `MONGODB_TEST_URI` to a **throwaway** database. The tests delete its users, posts and chats.

## Settings

Copy `.env.example` to `.env`. Every setting is optional for local use.

| Setting | Without it | With it |
|---|---|---|
| `MONGODB_URI` | Demo mode (JSON file) | MongoDB |
| `JWT_SECRET` | A random secret is generated and kept in the data folder | Logins stay valid across servers and redeploys |
| `OPENAI_API_KEY` | No AI chat, no translation of news and posts, no server-side speech | All of these work (billed by OpenAI) |
| `DATAGOV_API_KEY` | Sample mandi prices, labelled as sample | Live prices from data.gov.in (no trend data) |
| `VITE_AGRIGO_URL` | No AgriGo menu item | Adds a link to it (rebuild after changing) |

All screens are translated into the three languages without any key.

## Develop

```powershell
pnpm dev
```

The website runs on http://localhost:5173 and the API on http://localhost:8080.

```powershell
pnpm typecheck
```

```powershell
pnpm test
```

## Location on a phone

The weather uses the device's precise location. Browsers only share it with `https://` pages and with `localhost`, so on another device a plain `http://192.168.x.x` address gets the forecast for the profile's district instead.

To test on a phone, put a certificate in `.data/cert` (this folder is not committed), then start the secure dev server:

```bash
mkdir -p .data/cert
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -keyout .data/cert/key.pem -out .data/cert/cert.pem -subj "/CN=KisanConnect dev" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1,IP:<this computer's IP>"
pnpm dev:https
```

Open `https://<this computer's IP>:5173` on the phone. The certificate is self-signed, so the browser warns once. A hosted site needs a normal HTTPS certificate.

## Host it yourself

One Node process serves both the website and the API.

**On any server or Node host**

- Build command: `pnpm install --frozen-lockfile && pnpm build`
- Start command: `pnpm start`
- Set `MONGODB_URI` and a long random `JWT_SECRET` as environment variables. `PORT` is respected.
- Behind a proxy or on a hosting platform, set `TRUST_PROXY=1`.

**With Docker** (starts the app and its own MongoDB)

```powershell
docker compose up -d --build
```

Data is kept in Docker volumes. Leave `MONGODB_URI` empty to use the bundled database, which is not reachable from outside Docker.

**Before opening it to the public**

- Serve it over HTTPS. Login passwords must not travel unencrypted, and browsers only allow location and microphone on HTTPS or localhost.
- Mobile numbers are not verified (no OTP), and there is no password reset.
- The community has no moderation. Anyone with an account can post.
- Set a monthly spending limit in your OpenAI account. The built-in rate limit (`AI_RATE_LIMIT`) slows abuse but does not cap your bill.
- Back up your database.
- Never commit your `.env` file.

## Content to check

- Mandi prices without a data.gov.in key are invented examples.
- Community posts shipped with the app are samples.
- Scheme details and the Hindi and Kannada text should be reviewed by a fluent speaker and checked against official sites before real use.

## Layout

```
artifacts/kisan-connect   React + Vite + Tailwind website (3D scene in src/three)
artifacts/api-server      Express API with MongoDB (Mongoose)
lib/api-zod               Shared types and validation
lib/api-client-react      React Query hooks
lib/api-spec              OpenAPI summary
```

## API

Everything is under `/api`. "Signed in" endpoints use the session cookie set at sign-up or login.

| Method | Endpoint | Access |
|---|---|---|
| GET | `/healthz`, `/prices`, `/schemes`, `/news` | Public |
| POST | `/auth/signup`, `/auth/login`, `/auth/logout` | Public |
| GET, PATCH | `/auth/me` | Signed in |
| GET, POST | `/community/posts` | Signed in |
| POST | `/community/posts/:id/like`, `/community/posts/:id/replies` | Signed in |
| DELETE | `/community/posts/:id` | Signed in, own posts only |
| GET, DELETE | `/ai/history` | Signed in |
| POST | `/ai/chat`, `/translate` | Signed in |
| GET | `/tts` | Signed in |

## License

MIT
