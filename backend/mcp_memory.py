"""Optional MCP (Memory Context Protocol) integration using Qdrant vector DB.

Env-gated: if QDRANT_URL is not set, all calls no-op.
Used to store opportunity embeddings + query past outreach patterns.
"""
import os
import logging
import httpx
import hashlib
from typing import Any, Dict, List, Optional

log = logging.getLogger("mcp")

QDRANT_URL = os.environ.get("QDRANT_URL", "").rstrip("/")
QDRANT_API_KEY = os.environ.get("QDRANT_API_KEY", "")
COLLECTION_OPPS = os.environ.get("QDRANT_OPPS_COLLECTION", "freelance_opportunities")
COLLECTION_OUTREACH = os.environ.get("QDRANT_OUTREACH_COLLECTION", "freelance_outreach")
VECTOR_SIZE = 384  # sentence-transformers default size (or matches ecosystem convention)
TIMEOUT = 5.0


def _enabled() -> bool:
    return bool(QDRANT_URL)


def _headers() -> Dict[str, str]:
    h = {"Content-Type": "application/json"}
    if QDRANT_API_KEY:
        h["api-key"] = QDRANT_API_KEY
    return h


def _fake_embedding(text: str, size: int = VECTOR_SIZE) -> List[float]:
    """Deterministic pseudo-embedding.
    Used when no external embedding service is configured — lets the Qdrant flow
    exist end-to-end without pulling heavy ML deps. The ecosystem's own MCP layer
    is expected to overwrite these with proper embeddings when available.
    """
    h = hashlib.sha256(text.encode("utf-8")).digest()
    # Repeat bytes to fill vector; normalize into [-1, 1]
    raw = (h * ((size // len(h)) + 1))[:size]
    return [((b / 127.5) - 1.0) for b in raw]


async def _request(method: str, path: str, payload: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
    if not _enabled():
        return None
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            r = await client.request(
                method,
                f"{QDRANT_URL}{path}",
                json=payload,
                headers=_headers(),
            )
            if r.status_code >= 400:
                log.warning(f"qdrant {method} {path} -> {r.status_code}")
                return None
            return r.json() if r.content else {}
    except Exception as e:
        log.warning(f"qdrant {method} {path} failed: {e}")
        return None


async def ensure_collections() -> None:
    """Create the collections if they don't exist. Best-effort."""
    for name in (COLLECTION_OPPS, COLLECTION_OUTREACH):
        await _request("PUT", f"/collections/{name}", {
            "vectors": {"size": VECTOR_SIZE, "distance": "Cosine"},
        })


async def upsert_opportunity(opp: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    if not _enabled():
        return None
    text = f"{opp.get('title','')}\n\n{opp.get('description','')}"
    vector = _fake_embedding(text)
    point = {
        "points": [{
            "id": opp.get("id"),
            "vector": vector,
            "payload": {
                "title": opp.get("title"),
                "source": opp.get("source"),
                "automation_score": opp.get("automation_score"),
                "automation_type": opp.get("automation_type"),
                "status": opp.get("status"),
            },
        }],
    }
    return await _request("PUT", f"/collections/{COLLECTION_OPPS}/points?wait=true", point)


async def upsert_outreach(msg: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    if not _enabled():
        return None
    vector = _fake_embedding(msg.get("message", ""))
    point = {
        "points": [{
            "id": msg.get("id"),
            "vector": vector,
            "payload": {
                "opportunity_id": msg.get("opportunity_id"),
                "tone": msg.get("tone"),
                "status": msg.get("status"),
            },
        }],
    }
    return await _request("PUT", f"/collections/{COLLECTION_OUTREACH}/points?wait=true", point)


async def find_similar(query: str, collection: str = None, top_k: int = 5) -> List[Dict[str, Any]]:
    if not _enabled():
        return []
    coll = collection or COLLECTION_OPPS
    vector = _fake_embedding(query)
    r = await _request("POST", f"/collections/{coll}/points/search", {
        "vector": vector,
        "limit": top_k,
        "with_payload": True,
    })
    return (r or {}).get("result", []) if r else []


def status() -> Dict[str, Any]:
    return {"enabled": _enabled(), "url": QDRANT_URL or None}
