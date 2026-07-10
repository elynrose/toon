# Deploy Qanvaz to a web server

This guide covers building the deploy bundle from GitHub, uploading it to a VPS, and running without Firebase login (self-host / family use).

## Build the deploy bundle (on your machine)

Clone the repo and install dependencies:

```bash
git clone https://github.com/elynrose/toon.git
cd toon
npm install
cp .env.example .env
```

### No-login self-host (recommended for private servers)

You do **not** need `firebase-config.js` or Firebase Admin for a private server.

```bash
# Linux / macOS
export WEB_AUTH_MODE=off
export AUTH_MODE=off
export WEB_STORY_API_URL=https://yourdomain.com   # optional: bake API URL into web build
npm run package:deploy

# Windows PowerShell
$env:WEB_AUTH_MODE="off"
$env:AUTH_MODE="off"
$env:WEB_STORY_API_URL="https://yourdomain.com"
npm run package:deploy
```

Output:

| Path | Purpose |
| --- | --- |
| `dist-deploy/ai-playground-deploy.zip` | Full bundle to upload |
| `dist-deploy/ai-playground/web/` | Static site (nginx root) |
| `dist-deploy/ai-playground/api/` | Node story server |
| `dist-deploy/ai-playground/nginx.example.conf` | Reverse-proxy example |

`dist-deploy/` is **not** committed to Git (large zip). Build it locally or in CI.

### Login required (Firebase + Stripe)

```bash
cp firebase-config.example.js firebase-config.js
# Edit firebase-config.js with Firebase web app values

export WEB_AUTH_MODE=required
export AUTH_MODE=optional   # or required
npm run package:deploy
```

Configure Firebase Admin in `api/.env` for server-side sign-in and Pro entitlements.

---

## Upload to your server

1. Extract the zip on your VPS, e.g. `/var/www/qanvaz/`
2. Structure:

```
/var/www/qanvaz/
  web/                 ← nginx document root
  api/                 ← Node API
  nginx.example.conf
  DEPLOY.txt
```

---

## Configure the API

```bash
cd /var/www/qanvaz/api
cp .env.example .env
nano .env
```

### Minimal `.env` (no login, cloud OpenAI)

```env
NODE_ENV=production
STORY_SERVER_HOST=127.0.0.1
STORY_SERVER_PORT=3847

AUTH_MODE=off
ENTITLEMENTS_RELAXED=1

OPENAI_API_KEY=sk-your-key-here
```

### Minimal `.env` (fully offline — no OpenAI)

See [OFFLINE-SETUP.md](./OFFLINE-SETUP.md).

```env
NODE_ENV=production
STORY_SERVER_HOST=127.0.0.1
STORY_SERVER_PORT=3847

AUTH_MODE=off
ENTITLEMENTS_RELAXED=1
OFFLINE_AI=on
```

Install and start:

```bash
npm ci --omit=dev
npm start
# Or with PM2:
pm2 start ecosystem.config.cjs
```

Health check:

```bash
curl http://127.0.0.1:3847/health
```

---

## Configure nginx

Copy `nginx.example.conf`, set `server_name` and paths, enable SSL (Let's Encrypt).

Important locations:

- `/` → static files in `web/`
- `/api/` → proxy to `http://127.0.0.1:3847/api/`
- `/health` → proxy to API health endpoint

Reload nginx after changes.

---

## Configure the web app

1. Open `https://yourdomain.com`
2. Go to **Settings → Connection**
3. Set **Story API base URL** to `https://yourdomain.com` (same origin when nginx proxies `/api/`)
4. Click **Save story URL**, reload the stage tab

If you built with `WEB_STORY_API_URL`, this may already be set.

### Cloud AI keys

- Set `OPENAI_API_KEY` in `api/.env` **or** save in Settings → Cloud AI
- AI backgrounds and props need OpenAI in cloud mode

---

## Auth mode reference

| `AUTH_MODE` (api/.env) | API behavior |
| --- | --- |
| `off` | No Firebase tokens required |
| `optional` | Tokens required only if Firebase Admin is configured |
| `required` | Always require sign-in |

| `WEB_AUTH_MODE` (build env) | Web behavior |
| --- | --- |
| `off` | No login page; ships stub Firebase config |
| `optional` | Login if real `firebase-config.js` at build time |
| `required` | Login required; build fails without Firebase config |

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Settings can't save API key | Set `AUTH_MODE=off` in `api/.env`, restart API |
| "Could not reach settings API" | Set Story URL in Settings; check nginx `/api/` proxy |
| Background generate fails | Add `OPENAI_API_KEY` or use offline mode for chat only |
| Generate button disabled | Set `ENTITLEMENTS_RELAXED=1` or buy Pro (if Stripe configured) |

---

## Related docs

- [OFFLINE-SETUP.md](./OFFLINE-SETUP.md) — Whisper, Kokoro, Ollama, GGUF
- [PRODUCTION.md](./PRODUCTION.md) — Firebase, Stripe, signing, security
- [LAUNCHERS.md](../LAUNCHERS.md) — Desktop Electron launchers
