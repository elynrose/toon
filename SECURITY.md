# Security Policy

## Supported Versions

This project is early-stage open source. Security fixes are handled on the default branch.

## Reporting a Vulnerability

Please do not open a public issue for secrets, auth bypasses, billing issues, or private data exposure.

Instead, contact the maintainer privately through the GitHub repository owner profile. Include:

- A short description of the issue.
- Steps to reproduce.
- Impact and affected files or endpoints, if known.
- Whether any secret or personal data may have been exposed.

## Secret Handling

Never commit:

- `.env` or `.env.*`
- `firebase-config.js`
- Firebase Admin service-account JSON
- Stripe secret keys or webhook secrets
- OpenAI/OpenRouter API keys
- Local SQLite databases
- GGUF model weights unless their license permits redistribution and the project intentionally adds them

If a secret is committed by mistake, rotate it immediately. Removing it from a later commit is not enough once it has been pushed.
