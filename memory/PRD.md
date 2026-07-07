# AUTONOMIZE — Automation Command Center · PRD

## Original Problem Statement
Build a full-stack platform that scans freelance sites (Fiverr, Reddit, Upwork) for tasks
that can be fully automated. Identify opportunities, generate high-quality demos of the
automated solutions, and provide an orchestration dashboard (accessible via Telegram) to
manage outreach and sales.

## Ecosystem Integration
Sits inside the ANTIGRAVITY Mission Control / Hermes swarm ecosystem:
- Optional Swarm Orchestrator hooks (SWARM_ORCHESTRATOR_URL)
- Optional MCP / Qdrant vector memory (QDRANT_URL)
- Mission Control widget endpoint at GET /api/widget/summary
- Tiered LLM routing (Ollama free -> OpenRouter mid -> Emergent premium)
- Charity-bucket metadata (revenue_source = 'freelance_scanner_bpa')

## User Personas
- Automation solo-preneur closing freelance gigs via bots
- Agency owner qualifying inbound leads at scale
- Mission Control operator monitoring pipeline via Telegram

## Core Requirements (static)
- Discover freelance tasks (Reddit public JSON + Fiverr/Upwork curated + manual submit)
- Score automatability 0-100 using hybrid keyword + LLM analysis
- Generate demos in 4 formats (code, plan, mockup, video script)
- Draft AI outreach in 3 tones (professional, friendly, direct)
- Track pipeline: new -> approved -> contacted -> sold
- Telegram bot for approval + notifications (/start, /opportunities, /approve, /reject, /stats)
- Payment settings: CashApp / PayPal QR upload
- Analytics with recharts (pie/bar/line)

## Implemented (2026-02)
- FastAPI backend with JWT auth, MongoDB persistence, /api prefix
- Tiered LLM router (llm_router.py) with Ollama/OpenRouter/Emergent fallback
- Claude Sonnet 4.5 as default premium tier via EMERGENT_LLM_KEY
- Reddit public JSON scanner (5 hire subs) + Fiverr/Upwork curated samples
- All CRUD: opportunities, demos, outreach, payments, settings
- Widget endpoint /api/widget/summary (public, no auth)
- Swarm + MCP env-gated hooks fire on opportunity create/scan/outreach status change
- Telegram bot webhook + /start captures chat_id, high-score opps auto-notified
- React frontend: Landing, Auth, Dashboard, Opportunities (+ Detail), Outreach, Analytics, Settings
- Dark Swiss/high-contrast design (Cabinet Grotesk + JetBrains Mono, cyber yellow + electric blue)
- Framer Motion transitions, sonner toasts, recharts for analytics
- Backend tests: 26/26 pass; frontend e2e verified via Playwright

## Backlog (prioritized)
- P0: Parallelize scan LLM calls with asyncio.gather (currently sequential, 60-120s worst case)
- P1: Add Stripe payment flow with metadata.revenue_source for charity bucket routing
- P1: Real Fiverr scraping via BrowserBase or partner API (avoiding ToS)
- P2: Cursor pagination on /api/opportunities (currently 200 hardcoded)
- P2: Background job queue (Celery/RQ) for long-running scans
- P2: Custom scan filters (subreddit picker, keyword whitelist)
- P2: Outreach A/B testing + response tracking
