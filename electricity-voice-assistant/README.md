# TNEB Power Assist

Voice-first electricity support prototype with a live Sarvam mode and a
no-secrets Docker demo simulation.

## Docker demo (recommended for evaluators)

No `.env.local` and no API keys are required.

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000).

What you get:

- `NEXT_PUBLIC_DEMO_MODE=true` baked into the image
- Scripted simulation (clearly labelled) — no Sarvam network calls
- Editable complaint review → **Submit demo complaint** → DEMO receipt
- No claim that complaints are filed with TNEB

Stop with `Ctrl+C`, or:

```bash
docker compose down
```

### Manual Docker build

```bash
docker build --build-arg NEXT_PUBLIC_DEMO_MODE=true -t power-assist-demo .
docker run --rm -p 3000:3000 -e NEXT_PUBLIC_DEMO_MODE=true power-assist-demo
```

## Local development

```bash
npm install
npm run dev
```

### Demo mode locally

```bash
NEXT_PUBLIC_DEMO_MODE=true npm run dev
```

### Live Sarvam mode

1. Copy `.env.example` → `.env.local`
2. Set `NEXT_PUBLIC_DEMO_MODE=false` (or omit it)
3. Fill server-only secrets:

```bash
SARVAM_API_KEY=...
SARVAM_ORG_ID=...
SARVAM_WORKSPACE_ID=...
SARVAM_APP_ID=...
```

4. Run `npm run dev`

The browser never receives `SARVAM_API_KEY`. Live calls go through
`/api/sarvam/*`, which adds `X-API-Key` on the server.

## Production build (local)

```bash
NEXT_PUBLIC_DEMO_MODE=true npm run build
NEXT_PUBLIC_DEMO_MODE=true npm start
```

See [PROJECT_RULES.md](./PROJECT_RULES.md) for evaluator startup rules.
