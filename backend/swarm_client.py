"""Optional Swarm Orchestrator client for the ANTIGRAVITY Mission Control ecosystem.

Env-gated: if SWARM_ORCHESTRATOR_URL is not set, all calls no-op and return None.
Never raises — fire-and-forget by design so the main app is never blocked.
"""
import os
import logging
import httpx
from typing import Any, Dict, Optional

log = logging.getLogger("swarm")

SWARM_URL = os.environ.get("SWARM_ORCHESTRATOR_URL", "").rstrip("/")
SWARM_API_KEY = os.environ.get("SWARM_API_KEY", "")
TIMEOUT = 5.0


def _enabled() -> bool:
    return bool(SWARM_URL)


def _headers() -> Dict[str, str]:
    h = {"Content-Type": "application/json"}
    if SWARM_API_KEY:
        h["Authorization"] = f"Bearer {SWARM_API_KEY}"
    return h


async def _post(path: str, payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    if not _enabled():
        return None
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            r = await client.post(f"{SWARM_URL}{path}", json=payload, headers=_headers())
            if r.status_code >= 400:
                log.warning(f"swarm {path} -> {r.status_code}: {r.text[:200]}")
                return None
            return r.json()
    except Exception as e:
        log.warning(f"swarm {path} failed: {e}")
        return None


async def create_task(title: str, description: str, meta: Dict[str, Any] = None) -> Optional[Dict[str, Any]]:
    return await _post("/api/swarm/create-task", {
        "source": "freelance_scanner_bpa",
        "title": title,
        "description": description,
        "meta": meta or {},
    })


async def kanban_sync(task_id: str, status: str, meta: Dict[str, Any] = None) -> Optional[Dict[str, Any]]:
    return await _post("/api/swarm/kanban-sync", {
        "task_id": task_id,
        "status": status,
        "source": "freelance_scanner_bpa",
        "meta": meta or {},
    })


async def orchestrate(workflow: str, params: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    return await _post("/api/swarm/orchestrate", {
        "workflow": workflow,
        "source": "freelance_scanner_bpa",
        "params": params,
    })


async def memory_query(query: str, top_k: int = 5) -> Optional[Dict[str, Any]]:
    return await _post("/api/swarm/memory/query", {
        "query": query,
        "top_k": top_k,
        "source": "freelance_scanner_bpa",
    })


def status() -> Dict[str, Any]:
    return {"enabled": _enabled(), "url": SWARM_URL or None}
