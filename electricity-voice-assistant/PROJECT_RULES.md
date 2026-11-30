# Project rules — Electricity Voice Assistant

Follow these rules so evaluators (and teammates) can start the app reliably.

## Startup (required)

1. **One-command start** — Ship a working `docker-compose.yml`. Evaluators run:
   ```bash
   docker compose up --build
   ```
2. **Published port** — Map the app in compose, e.g. `ports: - "3000:3000"`. Opening that port must show **this app’s main screen**, not a default Next.js / nginx / blank server page.
3. **No secrets required** — The main screen must load without API keys (OpenAI, Google, etc.). We do not inject keys for you. If a feature needs a key, show a clear **“key not set”** message; do not crash or block the home screen.
4. **Env contract** — Document variables in `.env.example` with placeholders. The app must start with **no** `.env` file present. Never commit real secrets.

## Conventions

- Prefer graceful degradation for optional integrations (voice AI, external APIs).
- Keep Docker as the canonical path for “does it start?” checks; local `npm run dev` is for development only.
- When adding a new env var, update `.env.example` in the same change and ensure boot still works if it is empty/missing.
- Do not require network-only secrets at build time for the default image.

## Local development (optional)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Copy `.env.example` → `.env` only when you need optional features.
