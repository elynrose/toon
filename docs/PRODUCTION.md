# Production checklist

Use this guide before shipping AI Playground installers or hosting the story server for real users.

## Before you build installers

1. **Firebase web config** — Copy `firebase-config.example.js` to `firebase-config.js` and fill in real values. `npm run build` runs `prebuild-check` and fails if placeholders remain.
2. **Firebase Admin** — For server-side sign-in verification and Pro entitlements, set one of these in `.env` on the machine that runs the story server:
   - `GOOGLE_APPLICATION_CREDENTIALS` → path to a service-account JSON file (gitignored), or
   - `FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON` → inline JSON string
3. **Stripe (optional)** — Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_ID` for paid activation. Point the Stripe webhook to your hosted `POST /api/billing/stripe-webhook` endpoint.
4. **Inspect build output** — Confirm `dist-app/` does not contain `.env`, service-account JSON, `data/settings.sqlite`, `data/hf-cache/`, or `*.gguf` files.

```bash
npm run prebuild
npm run build:win
```

## Security model

| Layer | Behavior |
| --- | --- |
| Story server bind | `127.0.0.1` only — not reachable from the network by default |
| UI auth | Firebase sign-in via `auth-gate.js`; packaged builds refuse to run with placeholder config |
| API auth | When Firebase Admin credentials are configured (or `STRICT_AUTH=1`), mutating routes require a Bearer Firebase ID token |
| Pro gating | Story, backgrounds, props, offline LLM download, and non-preview lessons require active entitlements |
| Settings writes | Protected when strict auth is enabled — prevents other local processes from changing API keys |

Set `AUTH_RELAXED=1` only for local development without Firebase Admin credentials.

## Code signing (recommended)

Unsigned Windows installers trigger SmartScreen warnings. Unsigned macOS builds are blocked by Gatekeeper.

- **Windows** — Set `CSC_LINK` and `CSC_KEY_PASSWORD` (or use an EV certificate) and remove `signAndEditExecutable: false` from `package.json` when ready.
- **macOS** — Provide `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `CSC_LINK` for notarization. CI workflow `.github/workflows/build-mac-dmg.yml` currently builds unsigned DMGs for smoke testing.

## Environment matrix

| Deployment | UI | Story server | Firebase Admin | Stripe |
| --- | --- | --- | --- | --- |
| Electron desktop | Bundled on `127.0.0.1:3846` | Embedded on `127.0.0.1:3847` | `.env` on user machine (recommended) | Optional; webhook can be hosted |
| Story server only | External static host or Capacitor | `npm run story-server` | Required for entitlements | Required for billing |
| iOS (Capacitor) | `ios/App/App/public/` | External HTTPS URL in Settings | Same as hosted API | Same as hosted API |

## CI and tests

```bash
npm test
npm audit --audit-level=high
```

GitHub Actions runs tests on push/PR. Add signing secrets before publishing release artifacts from CI.

## Post-release operations

- Rotate API keys if a build artifact ever included `.env` or service-account JSON.
- Monitor Stripe webhooks and Firestore `entitlements` collection for activation issues.
- Use `GET /health` for liveness; production/packaged builds return a minimal payload without key or route details.

## Known limitations

- API keys in Settings are stored in local SQLite (`data/settings.sqlite`) as plaintext. The desktop threat model assumes a single user on localhost; use OS disk encryption for shared machines.
- `asar` is enabled with native-module unpack rules; verify offline AI and sqlite after packaging on each target OS.
- Auto-update is not configured yet — distribute new installers manually or add `electron-updater` when a release feed exists.
