# AI Playground (toon)

Desktop and web UI for live lip-sync characters, scene tools, AI story, chat, and optional **fully offline** AI (Whisper, Kokoro, Ollama or embedded GGUF). Uses a local **story server** (Node), **SQLite** for settings, **Firebase** for sign-in, and **Stripe** for Pro entitlements (Firestore).

## Quick start (desktop)

```bash
npm install
npm start
```

- **UI (Electron static server):** `http://127.0.0.1:3846` (default; override with `ELECTRON_UI_PORT`)
- **Story API:** `http://127.0.0.1:3847` (default; override with `STORY_SERVER_PORT`)

The Electron app loads `login.html` first. Use **Settings** in the app for API keys, story server URL, and offline/online AI mode.

## Story server only

```bash
npm run story-server
```

Binds to **127.0.0.1** only. Health check: `GET /health`.

## Environment

Copy `firebase-config.example.js` to `firebase-config.js` and paste your Firebase web app keys from the Firebase Console. For the iOS/Capacitor bundle, also copy to `ios/App/App/public/firebase-config.js` when building mobile. The real `firebase-config.js` files are gitignored.

Create a `.env` file in the project root (see keys below). Common variables:

| Variable | Purpose |
|----------|---------|
| `OPENAI_API_KEY` | Cloud OpenAI (optional if using local/offline) |
| `OPENROUTER_API_KEY` | OpenRouter (optional) |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Billing (optional) |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to Firebase **Admin** service account JSON (or `FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON` one-liner) |
| `OFFLINE_AI` / `offline_ai` / `LOCAL_AI_MODE` | If set to `on`, `local`, `1`, etc., forces **offline AI** and disables the Offline AI toggle until unset |

Never commit `.env` or `*firebase-adminsdk*.json`. Electron packaging excludes common credential filenames (see `package.json` → `build.files`).

## Offline AI & models

- Toggle **Offline AI** in Settings (unless env forces offline).
- Bundled / upgrade GGUF paths: see `data/models/README.md`.
- Scripts: `npm run download-bundled-gguf`, `npm run download-upgrade-gguf`.

## Mobile (Capacitor iOS)

Capacitor **`@capacitor/core`**, **`cli`**, and **`ios`** are aligned on **major 8**.

```bash
npm run mobile:prepare    # root → www → ios/App/App/public
npm run mobile:sync       # prepare + cap sync
npm run mobile:ios:open   # Xcode
```

`prepare-www.mjs` copies root HTML/CSS/JS, asset dirs (`characters`, `backgrounds`, `props`, `data`, `js`), builds `www/index.html` from `app.html`, then mirrors **`www`** into the iOS **`public`** folder.

## Tests

```bash
npm test
```

Runs unit tests for URL/offline helpers and a short **GET /health** smoke test (uses port **39875**).

## Maintenance scripts

| Script | Purpose |
|--------|---------|
| `npm run extract:app-stage` | Regenerate `js/app-stage.js` from inline `<script>` after `app.html` restore |
| `npm run patch:app-html-stage` | Replace large inline script with `<script src="js/app-stage.js">` |
| `npm run clean:dist` | Remove known `dist-*` build outputs |
| `npm run purge:dist` | Aggressive purge (deletes `app.asar` first, then folders); use if `clean:dist` leaves stubs |
| `npm run clean:www` | Delete generated `www/` (Capacitor input; run `mobile:prepare` to recreate) |
| `npm run clean:workspace` | `clean:dist` + `clean:www` — shrinks the tree before a release or fresh clone worktree |

## Production release (desktop)

1. **Close** any running **AI Playground** or **Electron** windows, and avoid leaving **File Explorer** focused inside `dist-*` or `node_modules\electron` (Windows locks `app.asar`). If `npm install` fails with **EBUSY** on `default_app.asar`, close **Cursor** briefly or run install/build from an external terminal, then retry.
2. **Secrets:** Confirm `.env` and Firebase service-account JSON are **not** in the repo and are only on the build machine. Run `npm run build` and inspect the output under `dist-app` (or your chosen output dir) for unexpected `.json` key files.
3. **Clean & verify:** `npm run clean:workspace` (optional), then `npm ci`, `npm test`, and `npm run build` (or `build:win` / `build:mac` as needed).
4. **Health:** After install, story server should log `http://127.0.0.1:3847` and `GET /health` should return JSON.

## Layout

- `electron/main.mjs` — Embedded UI port + story server.
- `server/story-server.mjs` — HTTP API entry (uses `server/lib/*`, `server/auth/*`).
- `server/local-ai.mjs` — Local LLM / ASR / TTS helpers.
- `app.html` / `js/app-stage.js` — Main UI shell + stage logic.
