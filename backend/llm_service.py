"""LLM-powered services: task analysis, demo generation, outreach writing.

Uses the tiered llm_router (Ollama -> OpenRouter -> Emergent) for cost destruction.
"""
import llm_router
from typing import Dict, Any


def keyword_score(title: str, description: str) -> int:
    return llm_router.keyword_score(title, description)


async def analyze_opportunity(title: str, description: str) -> Dict[str, Any]:
    """Hybrid LLM + keyword analysis. Uses premium tier (best JSON reliability)."""
    kw = keyword_score(title, description)

    system = (
        "You are an expert automation engineer evaluating freelance job posts to identify "
        "opportunities that can be fully or mostly automated using code, APIs, LLMs, or workflow tools. "
        "You reply ONLY with valid JSON. No markdown, no prose."
    )
    prompt = f"""Analyze the following freelance task. Reply ONLY with a JSON object using these exact keys:

{{
  "automation_score": <integer 0-100, how fully automatable>,
  "automation_type": "<short label like 'Web Scraping', 'LLM Content Generation', 'Data Pipeline', 'API Integration', 'Bot Automation', 'Manual'>",
  "reasoning": "<2-3 sentences explaining why>",
  "suggested_tools": ["<tool1>", "<tool2>", "<tool3>"],
  "time_estimate_hours": <float, hours to build the automation>,
  "recommended_price_usd": <float, fair price to charge the client>
}}

TASK TITLE: {title}

TASK DESCRIPTION:
{description}
"""
    routed = await llm_router.route(system, prompt, tier="premium")
    parsed = llm_router._extract_json(routed.get("text", "")) or {}

    llm_score = int(parsed.get("automation_score", 0) or 0)
    blended = int(round(0.7 * llm_score + 0.3 * (kw / 40 * 100)))
    blended = max(0, min(100, blended))

    return {
        "automation_score": blended,
        "automation_type": parsed.get("automation_type") or "Unknown",
        "reasoning": parsed.get("reasoning") or "Analysis unavailable.",
        "suggested_tools": parsed.get("suggested_tools") or [],
        "time_estimate_hours": float(parsed.get("time_estimate_hours") or 0),
        "recommended_price_usd": float(parsed.get("recommended_price_usd") or 0),
        "_llm_used": routed.get("used"),
    }


async def classify_simple(title: str, description: str) -> Dict[str, Any]:
    """Cheap tier: quick binary automatable / not-automatable classification."""
    system = "You classify freelance tasks. Reply ONLY with JSON {\"automatable\": bool, \"confidence\": 0-1}."
    prompt = f"TITLE: {title}\n\nDESC: {description[:800]}\n\nIs this task fully automatable?"
    routed = await llm_router.route(system, prompt, tier="simple")
    parsed = llm_router._extract_json(routed.get("text", "")) or {}
    return {
        "automatable": bool(parsed.get("automatable")),
        "confidence": float(parsed.get("confidence") or 0),
        "_llm_used": routed.get("used"),
    }


async def generate_demo(title: str, description: str, demo_type: str, automation_type: str = "") -> Dict[str, Any]:
    """Generate a high-quality demo. Uses premium tier for code fidelity."""
    if demo_type == "code":
        system = (
            "You are a senior Python automation engineer. Generate clean, working, well-commented "
            "code demos. Reply ONLY with JSON."
        )
        prompt = f"""Create a production-ready Python script that demonstrates how to automate this task:

TITLE: {title}
DESCRIPTION: {description}
AUTOMATION TYPE: {automation_type}

Return the response as JSON with keys:
{{
  "title": "<short demo title>",
  "language": "python",
  "content": "<the complete code as a string, with brief inline comments and a docstring at top>"
}}
"""
    elif demo_type == "mockup":
        system = "You are a UX designer describing an interactive mockup for an automation tool. Reply ONLY with JSON."
        prompt = f"""Design an interactive mockup description for this automation:

TITLE: {title}
DESCRIPTION: {description}

Return JSON:
{{
  "title": "<mockup title>",
  "content": "<detailed markdown description of the mockup UI, screens, user flow, and key components>"
}}
"""
    elif demo_type == "video":
        system = "You are a video script writer for automation product demos. Reply ONLY with JSON."
        prompt = f"""Write a 60-second product demo video script for this automation:

TITLE: {title}
DESCRIPTION: {description}

Return JSON:
{{
  "title": "<video title>",
  "content": "<full video script with scene-by-scene breakdown, voiceover, and visual cues>"
}}
"""
    else:  # text
        system = "You are an automation consultant writing implementation plans. Reply ONLY with JSON."
        prompt = f"""Write a detailed implementation plan to automate this task:

TITLE: {title}
DESCRIPTION: {description}

Return JSON:
{{
  "title": "<plan title>",
  "content": "<markdown implementation plan with steps, architecture, tech stack, timeline, and deliverables>"
}}
"""
    routed = await llm_router.route(system, prompt, tier="premium")
    parsed = llm_router._extract_json(routed.get("text", "")) or {}
    return {
        "title": parsed.get("title") or f"{demo_type.title()} Demo",
        "content": parsed.get("content") or "Demo content unavailable.",
        "language": parsed.get("language"),
        "_llm_used": routed.get("used"),
    }


async def generate_outreach(title: str, description: str, tone: str = "professional",
                             suggested_tools=None, similar_examples: list = None) -> str:
    """Generate a personalized outreach message. Uses mid tier by default."""
    tools_str = ", ".join(suggested_tools or [])
    system = (
        f"You are a top-performing freelancer who writes outreach messages that convert. "
        f"Tone: {tone}. Keep it short (120-180 words), personal, and lead with value. "
        f"No fake compliments. Reply with ONLY the message text — no preamble, no signature block."
    )
    ctx_block = ""
    if similar_examples:
        ctx_block = "\n\nEXAMPLES OF PAST MESSAGES THAT WORKED (draw style/tone hints only, do not copy):\n"
        for i, ex in enumerate(similar_examples[:3], 1):
            ctx_block += f"[{i}] {ex[:250]}\n"

    prompt = f"""Write an outreach message to a client who posted this task. Show you understand the problem
and pitch an automation solution. Mention that you can deliver a working demo quickly.

TASK TITLE: {title}
TASK DESCRIPTION: {description}
YOU CAN USE: {tools_str}
TONE: {tone}{ctx_block}
"""
    routed = await llm_router.route(system, prompt, tier="mid")
    text = (routed.get("text") or "").strip()
    if not text:
        return f"Hey — saw your post about '{title}'. I can automate this end-to-end and send a working demo within 24 hours. Interested?"
    return text
