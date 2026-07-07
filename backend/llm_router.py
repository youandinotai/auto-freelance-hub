"""Tiered LLM router: Ollama (free/local) -> OpenRouter (mid) -> Emergent (premium).

Env-gated. Each tier auto-skipped if creds not set.
Existing emergentintegrations LlmChat path is the premium fallback.
"""
import os
import re
import json
import uuid
import logging
import httpx
from typing import Any, Dict, Optional, List

log = logging.getLogger("llm")

EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
OLLAMA_URL = os.environ.get("OLLAMA_URL", "").rstrip("/")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3.1:8b")
OPENROUTER_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.environ.get(
    "OPENROUTER_MODEL",
    "meta-llama/llama-3.1-8b-instruct:free",
)

DEFAULT_PROVIDER = "anthropic"
DEFAULT_MODEL = "claude-sonnet-4-5-20250929"

# --- Task complexity tiers ---
# simple    -> classification, keyword tagging, dedupe checks. Try Ollama first.
# mid       -> outreach drafts, plan generation. Try OpenRouter.
# premium   -> full opportunity analysis with structured JSON. Emergent (Claude).

TIER_ORDER = {
    "simple": ["ollama", "openrouter", "emergent"],
    "mid": ["openrouter", "ollama", "emergent"],
    "premium": ["emergent"],
}


async def _call_ollama(system: str, prompt: str) -> Optional[str]:
    if not OLLAMA_URL:
        return None
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            r = await client.post(f"{OLLAMA_URL}/api/chat", json={
                "model": OLLAMA_MODEL,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
                "stream": False,
            })
            if r.status_code >= 400:
                log.warning(f"ollama {r.status_code}")
                return None
            data = r.json()
            return (data.get("message") or {}).get("content")
    except Exception as e:
        log.warning(f"ollama failed: {e}")
        return None


async def _call_openrouter(system: str, prompt: str) -> Optional[str]:
    if not OPENROUTER_KEY:
        return None
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {OPENROUTER_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": OPENROUTER_MODEL,
                    "messages": [
                        {"role": "system", "content": system},
                        {"role": "user", "content": prompt},
                    ],
                },
            )
            if r.status_code >= 400:
                log.warning(f"openrouter {r.status_code}: {r.text[:200]}")
                return None
            data = r.json()
            return data["choices"][0]["message"]["content"]
    except Exception as e:
        log.warning(f"openrouter failed: {e}")
        return None


async def _call_emergent(system: str, prompt: str, provider: str = DEFAULT_PROVIDER, model: str = DEFAULT_MODEL) -> Optional[str]:
    if not EMERGENT_KEY:
        return None
    try:
        # Deferred import so the module can load even without the library
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        session_id = f"session-{uuid.uuid4()}"
        chat = LlmChat(
            api_key=EMERGENT_KEY,
            session_id=session_id,
            system_message=system,
        ).with_model(provider, model)
        return await chat.send_message(UserMessage(text=prompt))
    except Exception as e:
        log.warning(f"emergent failed: {e}")
        return None


async def route(system: str, prompt: str, tier: str = "premium",
                provider: str = DEFAULT_PROVIDER, model: str = DEFAULT_MODEL) -> Dict[str, Any]:
    """Try providers in tier order until one returns a non-empty response."""
    order = TIER_ORDER.get(tier, TIER_ORDER["premium"])
    for name in order:
        if name == "ollama":
            resp = await _call_ollama(system, prompt)
        elif name == "openrouter":
            resp = await _call_openrouter(system, prompt)
        elif name == "emergent":
            resp = await _call_emergent(system, prompt, provider, model)
        else:
            resp = None
        if resp and resp.strip():
            return {"text": resp, "used": name, "tier": tier}
    return {"text": "", "used": None, "tier": tier}


def _extract_json(text: str) -> Optional[Dict[str, Any]]:
    if not text:
        return None
    text = re.sub(r"```(?:json)?", "", text).replace("```", "").strip()
    match = re.search(r"\{[\s\S]*\}", text)
    if not match:
        return None
    try:
        return json.loads(match.group(0))
    except Exception:
        return None


# --- Public tier-aware helpers used by services ---
AUTOMATION_KEYWORDS = [
    "scrape", "scraping", "automate", "automation", "bot",
    "data entry", "copy paste", "spreadsheet", "excel", "csv",
    "api", "integration", "webhook", "cron", "schedule",
    "extract", "parse", "convert", "generate", "batch",
    "repetitive", "manual", "workflow", "pipeline",
    "email blast", "outreach", "linkedin", "twitter",
    "reddit", "monitor", "alert", "notification",
    "chatbot", "gpt", "openai", "llm", "ai",
    "resume", "cover letter", "content", "seo",
    "excel formula", "vba", "macro", "zapier", "make.com",
    "form filling", "lead generation", "prospecting",
]


def keyword_score(title: str, description: str) -> int:
    text = f"{title} {description}".lower()
    hits = sum(1 for kw in AUTOMATION_KEYWORDS if kw in text)
    return min(40, hits * 8)


def status() -> Dict[str, Any]:
    return {
        "emergent": bool(EMERGENT_KEY),
        "ollama": bool(OLLAMA_URL),
        "openrouter": bool(OPENROUTER_KEY),
        "default_model": DEFAULT_MODEL,
        "default_provider": DEFAULT_PROVIDER,
    }
