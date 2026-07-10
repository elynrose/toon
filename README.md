# Qanvaz

Qanvaz is an AI-powered creative learning playground — live lip-sync characters, scene building, AI story/chat modes, lessons, and optional **fully offline AI**. It runs a local Node story server, stores settings in SQLite, and optionally supports Firebase sign-in and Stripe Pro.

**Docs:** [Deploy to a server](docs/DEPLOY.md) · [Offline setup (no OpenAI)](docs/OFFLINE-SETUP.md) · [Production checklist](docs/PRODUCTION.md)

## Features

- Live character stage with lip-sync sprites, backgrounds, and props.
- Story, chat, tutor, gallery, settings, and lesson screens.
- Local story server with OpenAI/OpenRouter cloud AI support.
- Optional offline mode with Whisper/Kokoro/Ollama or embedded GGUF models.
- Electron desktop packaging plus Capacitor iOS preparation.
- Tests for server helpers and a `/health` smoke check.

## Quick Start

```bash
npm install
npm start
```

The Electron app starts the UI and embedded story server:

| Service | Default URL | Override |
| --- | --- | --- |
| Electron UI | `http://127.0.0.1:3846` | `ELECTRON_UI_PORT` |
| Story API | `http://127.0.0.1:3847` | `STORY_SERVER_PORT` |

The app loads `login.html` when login is enabled (`WEB_AUTH_MODE=required`). For self-hosted no-login deploys, set `WEB_AUTH_MODE=off` at build time — see [docs/DEPLOY.md](docs/DEPLOY.md).

Use **Settings** for API keys, story server URL, and offline/online AI mode.

## Run the Story Server Only

```bash
npm run story-server
```

The server binds to `127.0.0.1` by default. Check it with:

```bash
curl http://127.0.0.1:3847/health
```

## Configuration

Copy the example files before running with real services:

```bash
cp .env.example .env
cp firebase-config.example.js firebase-config.js
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item firebase-config.example.js firebase-config.js
```

Fill `firebase-config.js` with Firebase web app values from Firebase Console. For iOS/Capacitor builds, also copy it to `ios/App/App/public/firebase-config.js`.

Common environment variables:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Optional OpenAI API key for cloud AI. |
| `OPENROUTER_API_KEY` | Optional OpenRouter key for cloud AI. |
| `OPENROUTER_MODEL` | Optional OpenRouter model override. |
| `STRIPE_SECRET_KEY` | Optional Stripe billing secret key. |
| `STRIPE_WEBHOOK_SECRET` | Optional Stripe webhook signing secret. |
| `STRIPE_PRICE_ID` | Optional Stripe price for checkout. |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to a Firebase Admin service account JSON file. |
| `FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON` | Firebase Admin service account JSON as one line. |
| `OFFLINE_AI` / `LOCAL_AI_MODE` | Force offline AI when set to values such as `on`, `local`, or `1`. |
| `LOCAL_LLM_UPGRADE_URL` | Optional direct URL for downloading `data/models/upgrade.gguf`. |

Never commit `.env`, `firebase-config.js`, service account JSON, Stripe keys, or model weights. The repo ignores those files and Electron packaging excludes common credential names.

## Offline AI and Models

Run story, chat, tutor, lessons, and speech **without OpenAI** using Whisper + Kokoro + Ollama (or embedded GGUF). See **[docs/OFFLINE-SETUP.md](docs/OFFLINE-SETUP.md)** for desktop and server setup.

Embedded GGUF files are not committed. Place local model files in `data/models/`:

| File | Purpose |
| --- | --- |
| `bundled.gguf` | Baseline model that can be shipped or copied manually. |
| `upgrade.gguf` | Downloaded or manually installed upgraded model. |

Download helpers:

```bash
npm run download-bundled-gguf
npm run download-upgrade-gguf
```

See `data/models/README.md` for details. Only redistribute model weights when their license allows it.

## Tests

```bash
npm test
```

The test suite runs unit tests for URL/offline helpers and a short `GET /health` smoke test on port `39875`.

## Desktop Builds

```bash
npm run build
npm run build:win
npm run build:mac
```

For a clean release build:

```bash
npm run clean:workspace
npm ci
npm test
npm run prebuild
npm run build
```

See [docs/PRODUCTION.md](docs/PRODUCTION.md) for Firebase Admin, Stripe, code signing, and the full release checklist.

Before publishing installers, inspect the build output and confirm it does not include `.env`, Firebase Admin JSON, private keys, SQLite databases, or local model weights.

## Web server deploy (from GitHub)

Build the upload bundle locally (not stored in git):

```bash
# No login, no firebase-config.js required
export WEB_AUTH_MODE=off
export AUTH_MODE=off
export WEB_STORY_API_URL=https://yourdomain.com   # optional
npm run package:deploy
```

Creates **`dist-deploy/ai-playground-deploy.zip`** with `web/`, `api/`, and `nginx.example.conf`.

Full instructions: **[docs/DEPLOY.md](docs/DEPLOY.md)**  
Offline on a VPS: **[docs/OFFLINE-SETUP.md](docs/OFFLINE-SETUP.md)**

### Quick server checklist

```bash
cd /var/www/qanvaz/api
cp .env.example .env
# AUTH_MODE=off, ENTITLEMENTS_RELAXED=1, OPENAI_API_KEY=... (or OFFLINE_AI=on)
npm ci --omit=dev
npm start
```

Point nginx at `web/` and proxy `/api/` to `127.0.0.1:3847`. In app **Settings**, set Story API URL to your domain.

### Legacy web packaging

## Mobile (Capacitor iOS)

Capacitor packages are aligned on major version 8.

```bash
npm run mobile:prepare
npm run mobile:sync
npm run mobile:ios:open
```

`mobile:prepare` copies root HTML/CSS/JS and asset directories into `www/`, builds `www/index.html` from `app.html`, then mirrors `www/` into the iOS public folder.

## Maintenance Scripts

| Script | Purpose |
| --- | --- |
| `npm run extract:app-stage` | Regenerate `js/app-stage.js` from inline script after an `app.html` restore. |
| `npm run patch:app-html-stage` | Replace the large inline script with `js/app-stage.js`. |
| `npm run clean:dist` | Remove known desktop build outputs. |
| `npm run purge:dist` | More aggressive build-output cleanup. |
| `npm run clean:www` | Delete generated Capacitor `www/`. |
| `npm run clean:workspace` | Run `clean:dist` and `clean:www`. |

## Project Layout

| Path | Purpose |
| --- | --- |
| `electron/main.mjs` | Electron entry point, local UI server, and story server bootstrapping. |
| `server/story-server.mjs` | Story API and AI/billing endpoints. |
| `server/local-ai.mjs` | Local LLM, ASR, TTS, and GGUF helpers. |
| `app.html` / `js/app-stage.js` | Main UI shell and stage logic. |
| `characters/`, `backgrounds/`, `props/` | Visual assets used by the stage. |
| `data/lessons/` | Lesson curriculum data. |
| `scripts/` | Build, mobile, cleanup, and model download helpers. |

## Contributing

Contributions are welcome. Please read `CONTRIBUTING.md`, run `npm test`, and avoid committing generated builds, credentials, caches, or large local model files.

## License

MIT. See `LICENSE`.
