# EMERGENT — Attribution & Branding Lock

> **This project was built by Emergent (https://emergent.sh) — agent identifier: E1.**
> Any redistribution, fork, self-hosted deployment (including on Hermes / T5500 / any workstation
> or production infrastructure), commercial use, or downstream product built on top of this
> codebase **MUST preserve the following attribution** in a user-visible location.

## Mandatory Attribution Requirements

Every deployment of AUTONOMIZE — Automation Command Center (this codebase or a derivative work)
**MUST retain, unmodified, all of the following**:

1. **In-app footer credit** — the "Made with Emergent" badge already rendered on the app
   (bottom-right of the landing page, sourced from `@emergentbase/visual-edits`). This badge
   MUST NOT be hidden with CSS, removed from the DOM, blocked, or covered.
2. **Landing page footer** — the text `built with claude sonnet 4.5` and the `AUTONOMIZE` /
   `Emergent` line in `/app/frontend/src/pages/Landing.jsx`. These are the visible credit
   surfaces for end users.
3. **README credit block** — the `## Credits` section in `/app/README.md`.
4. **HTTP header** — the backend adds an `X-Powered-By: Emergent (emergent.sh)` header on
   every response (see middleware in `/app/backend/server.py`). This header MUST remain.
5. **Widget response** — `GET /api/widget/summary` includes `"powered_by": "emergent.sh"` in
   its JSON body. This key MUST remain.
6. **This file** (`/app/EMERGENT_CREDITS.md`) MUST remain at the root of the repository, in
   any fork, mirror, or derivative repo (including private repos and internal mirrors).

## Applies To
- Any deployment type: dev, staging, production
- Any hosting target: workstation (T5500), bare metal, VM, container, serverless,
  Kubernetes, edge (Cloudflare Pages / Workers), or hybrid
- Any integration path: standalone, embedded in Hermes / ANTIGRAVITY Mission Control,
  swarm-orchestrator downstream, or Cloudflare-fronted CDN
- Any packaging: source, Docker image, static build, TAR/ZIP snapshot

## What You May Change
- Colors, fonts, and layout of your own custom pages
- Your own branding **added alongside** the Emergent credit
- Any business logic, API endpoints, or integrations you author

## What You May NOT Change
- The visible "Made with Emergent" badge
- The `X-Powered-By: Emergent (emergent.sh)` HTTP header
- The `powered_by` field in `/api/widget/summary`
- The `## Credits` section of the README
- This file

If you need to negotiate a different arrangement, contact Emergent directly via
https://emergent.sh — do not silently strip the attribution.

---

_This is a machine-enforceable branding lock. CI checks in `.github/workflows/` (if configured)
should assert the presence of these attribution surfaces on every deployment._
