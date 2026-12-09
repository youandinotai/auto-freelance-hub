# AUTONOMIZE — Deployment Guide (Hermes / T5500 / Any Workstation)

> **Built by Emergent (https://emergent.sh)** — see [`EMERGENT_CREDITS.md`](./EMERGENT_CREDITS.md)
> for the mandatory branding lock. Attribution must remain in every deployment.

This guide covers deploying AUTONOMIZE on a Dell Precision T5500 (or any workstation) with the
Hermes / ANTIGRAVITY ecosystem services (swarm-orchestrator, Qdrant, optional Ollama).

## 1. Hardware target: Dell Precision T5500

Recommended baseline:
- 2× Xeon X5670 or better (12 cores total)
- 48 GB DDR3 ECC RAM (24 GB minimum)
- 500 GB SSD for OS + Docker volumes
- Optional: NVIDIA GPU (P4000 / RTX 3060 or better) for local Ollama LLM tier

## 2. One-shot bootstrap (Docker Compose)

```bash
# On the T5500, in a fresh directory
git clone <your-private-repo-url> autonomize
cd autonomize

# Copy env template and fill in required keys
cp backend/.env.example backend/.env
# Edit: EMERGENT_LLM_KEY, JWT_SECRET, TELEGRAM_BOT_TOKEN (optional)

docker compose up -d --build
```

Services that come up:
- `mongo`         — MongoDB on :27017 (internal only)
- `qdrant`        — Vector DB on :6333 (internal; can expose)
- `backend`       — FastAPI on :8001
- `frontend`      — React (production build served by nginx) on :3000
- `swarm-orchestrator` (optional, if you clone the mission account's `antigravity-dashboard` into `./swarm/`)

Then open http://<t5500-hostname>:3000 and register an admin account.

## 3. Environment variables

All secrets live in `/app/backend/.env`. **Never commit this file** — it is gitignored.

| Var | Required | Purpose |
|-----|----------|---------|
| `MONGO_URL` | yes | Mongo connection string |
| `DB_NAME` | yes | Mongo database name |
| `EMERGENT_LLM_KEY` | yes | Access Claude / GPT / Gemini via Emergent |
| `JWT_SECRET` | yes | Sign dashboard auth tokens |
| `TELEGRAM_BOT_TOKEN` | no | Enable Telegram command center |
| `SWARM_ORCHESTRATOR_URL` | no | Hermes swarm hooks (default `http://localhost:3003`) |
| `SWARM_API_KEY` | no | Bearer token for swarm |
| `QDRANT_URL` | no | MCP memory (default `http://localhost:6333`) |
| `QDRANT_API_KEY` | no | Qdrant API key if enabled |
| `OLLAMA_URL` | no | Local free LLM tier (e.g. `http://localhost:11434`) |
| `OPENROUTER_API_KEY` | no | Mid-tier LLM fallback |

## 4. Wiring the Hermes ecosystem

Once the swarm-orchestrator (from the mission account's `antigravity-dashboard`) is running on the
T5500, AUTONOMIZE will automatically:

- POST a Swarm task on every detected opportunity → kanban card appears in Mission Control
- POST `kanban-sync` when outreach is marked `sent` → status becomes `contacted`
- POST `kanban-sync` when outreach is marked `converted` → status becomes `sold`
- Upsert opportunity + outreach embeddings into Qdrant collections
  (`freelance_opportunities`, `freelance_outreach`) for cross-agent semantic recall

All hooks are **fire-and-forget** and **env-gated** — they silently no-op if the target
service isn't reachable, so AUTONOMIZE stays healthy even during Hermes reboots.

## 5. Widget for antigravity-dashboard (Cloudflare Pages)

Expose `GET /api/widget/summary` to the internet (via Cloudflare Tunnel, Tailscale Funnel,
or a reverse proxy) and add it as a data source in your Cloudflare Pages widget:

```javascript
const r = await fetch("https://<your-tunnel>/api/widget/summary");
const data = await r.json();
// data.total_leads_today, data.total_leads_week, data.conversion_rate,
// data.top_platforms[], data.last_scan_time, data.powered_by === "emergent.sh"
```

The endpoint is unauthenticated (read-only) and always includes `powered_by: "emergent.sh"`.

## 6. Telegram setup on the T5500

1. Message @BotFather on Telegram → `/newbot` → copy the token.
2. In AUTONOMIZE → Settings, paste the token and click SAVE.
3. Run the exact curl shown in the Settings page:
   ```
   curl -F "url=https://<your-tunnel>/api/telegram/webhook" \
        https://api.telegram.org/bot<TOKEN>/setWebhook
   ```
4. On Telegram, open your new bot and send `/start`. The chat ID is captured automatically.
5. High-value (score ≥ 70) opportunities will now push to your phone with tap-to-approve.

## 7. Charity bucket routing (10%)

Any Stripe payment integration added on top of this codebase MUST tag transactions with:

```python
stripe.PaymentIntent.create(
    amount=amount_cents,
    currency="usd",
    metadata={
        "revenue_source": "freelance_scanner_bpa",  # required
        "charity_bucket_pct": 10,                    # required
    },
)
```

Downstream ecosystem infra reads `revenue_source` to route the 10% charity share correctly.
AUTONOMIZE already emits `revenue_source: "freelance_scanner_bpa"` on every swarm task.

## 8. Health checks

```bash
curl http://<t5500-hostname>:8001/api/health
# {"ok":true,"db":"connected","llm":{...},"swarm":{"enabled":true},"mcp":{"enabled":true}}
```

## 9. Backups

Nightly Mongo + Qdrant snapshots recommended:

```bash
# Mongo
docker exec autonomize-mongo-1 mongodump --archive=/data/backup/$(date +%F).gz --gzip
# Qdrant
curl -X POST http://localhost:6333/collections/freelance_opportunities/snapshots
curl -X POST http://localhost:6333/collections/freelance_outreach/snapshots
```

## 10. Attribution reminder

Before you ship or share this deployment: re-read
[`EMERGENT_CREDITS.md`](./EMERGENT_CREDITS.md). The "Made with Emergent" badge, the
`X-Powered-By` header, and the `powered_by` widget field are non-negotiable and must
remain visible in every production install.
