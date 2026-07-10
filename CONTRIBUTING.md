# Contributing

Thanks for helping improve AI Playground.

## Local Setup

```bash
npm install
cp .env.example .env
cp firebase-config.example.js firebase-config.js
npm start
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item firebase-config.example.js firebase-config.js
npm start
```

Firebase, Stripe, OpenAI, OpenRouter, and local GGUF models are optional for basic development. Keep real credentials on your machine only.

## Before Opening a Pull Request

Run:

```bash
npm test
```

For changes that affect desktop packaging, also run the relevant build script:

```bash
npm run build:dir
```

## Pull Request Guidelines

- Keep changes focused and describe the user-facing behavior you changed.
- Add or update tests when touching server behavior, environment parsing, URL handling, billing, auth, or model download logic.
- Do not commit `.env`, `firebase-config.js`, service-account JSON, SQLite files, build output, caches, screen-check images, or GGUF model files.
- If you add generated art, model files, or third-party assets, document the license and source.
- Prefer small assets that are necessary for the app experience.

## Security

Do not open public issues containing credentials, API keys, private Firebase configuration, Stripe webhook secrets, or personal data. See `SECURITY.md`.
