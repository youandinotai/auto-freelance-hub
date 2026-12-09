# AUTONOMIZE — Automation Command Center

> **Built with Emergent** (https://emergent.sh) — Agent E1
> Scans freelance sites for automatable gigs, generates working demos, and closes deals
> from a Telegram command center.

![Made with Emergent](https://img.shields.io/badge/Made%20with-Emergent-FFD700?style=flat-square&labelColor=000)

## What it does

- **Scans** Reddit hire subs + curated Fiverr/Upwork streams for freelance tasks
- **Scores** each task 0-100 for automatability via Claude Sonnet 4.5 + keyword hybrid
- **Generates** working demos (Python code, implementation plan, mockup spec, video script)
- **Drafts** AI outreach in professional / friendly / direct tones
- **Orchestrates** the pipeline via a Telegram bot (`/opportunities`, `/approve`, `/reject`, `/stats`)
- **Tracks** revenue with a full analytics dashboard (recharts)

## Stack

- **Backend:** FastAPI + Motor + MongoDB + Emergent LLM Key (Claude / GPT / Gemini)
- **Frontend:** React 19 + Tailwind + shadcn/ui + framer-motion + recharts
- **Ecosystem:** Optional hooks to Hermes swarm-orchestrator + Qdrant MCP memory

## Quick start (local dev)

```bash
# Backend
cd backend && pip install -r requirements.txt
# copy backend/.env.example -> backend/.env and fill EMERGENT_LLM_KEY etc.

# Frontend
cd frontend && yarn install

# Both are run by supervisor in the Emergent pod.
# For local dev: run backend with `uvicorn server:app --reload --port 8001`
# and frontend with `yarn start`.
```

## Production deploy

See [`DEPLOY.md`](./DEPLOY.md) for Docker Compose deployment on a Dell Precision T5500
with the Hermes / ANTIGRAVITY ecosystem.

## API surface (short list)

- `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me`
- `POST /api/scan/quick` · `POST /api/scan`
- `GET/POST/PATCH/DELETE /api/opportunities[/{id}]`
- `POST /api/demos` (types: `code`, `text`, `mockup`, `video`)
- `POST/PATCH /api/outreach`
- `GET/POST/DELETE /api/payments`
- `GET/PATCH /api/settings` · `POST /api/telegram/webhook` · `POST /api/telegram/test`
- `GET /api/analytics/summary`
- `GET /api/widget/summary` — Mission Control widget (public, no auth)

## Credits

**This project is built by [Emergent](https://emergent.sh) — Agent E1.**

- LLM reasoning: **Claude Sonnet 4.5** via the Emergent Universal LLM Key
- Design system: bespoke Swiss / High-Contrast dark theme (Cabinet Grotesk + JetBrains Mono)
- Ecosystem: designed to integrate with the **Hermes / ANTIGRAVITY Mission Control** swarm
  by the mission account (`antigravity-dashboard`, `ai-marketplace-grok-production`)

**Attribution is required for every deployment** — see [`EMERGENT_CREDITS.md`](./EMERGENT_CREDITS.md).
The "Made with Emergent" badge, the `X-Powered-By: Emergent` HTTP header, and the
`powered_by: emergent.sh` field on `/api/widget/summary` are non-removable branding surfaces.

## License

Private / bespoke. Redistribution requires preserving Emergent attribution per
`EMERGENT_CREDITS.md`.
