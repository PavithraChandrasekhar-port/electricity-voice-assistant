# Electricity Voice Assistant

Voice-first helper for electricity bills, usage, and outages.

## How to run (evaluators)

From this directory:

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). No `.env` or API keys are required to see the main screen.

See [PROJECT_RULES.md](./PROJECT_RULES.md) for startup and env rules.

## Local development

```bash
npm install
npm run dev
```

Optional env vars are listed in [`.env.example`](./.env.example). Copy to `.env` only when you need those features.
