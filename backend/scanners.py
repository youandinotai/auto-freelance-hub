"""Freelance-site scanners (Reddit public JSON + Fiverr/Upwork stubs)."""
import os
import re
import httpx
from typing import List, Dict, Any

REDDIT_SUBS_DEFAULT = ["forhire", "slavelabour", "DoneDirtCheap", "hiring", "jobbit"]
USER_AGENT = "AutomationScannerBot/1.0"


async def scan_reddit(subreddits: List[str] = None, limit: int = 10) -> List[Dict[str, Any]]:
    """Pull recent posts from Reddit public JSON endpoints."""
    subs = subreddits or REDDIT_SUBS_DEFAULT
    results = []
    async with httpx.AsyncClient(timeout=15, headers={"User-Agent": USER_AGENT}) as client:
        for sub in subs:
            try:
                url = f"https://www.reddit.com/r/{sub}/new.json?limit={limit}"
                r = await client.get(url)
                if r.status_code != 200:
                    continue
                data = r.json()
                for post in data.get("data", {}).get("children", []):
                    p = post.get("data", {})
                    title = p.get("title", "").strip()
                    body = p.get("selftext", "").strip()
                    # Skip [HIRING] posts that seem to hire developers already? Include all for now.
                    # Skip clearly [FOR HIRE] posts (someone offering services)
                    if re.search(r"\[for\s*hire\]", title, re.I):
                        continue
                    if not body and len(title) < 40:
                        continue
                    results.append({
                        "title": title[:250],
                        "description": body[:4000] or title,
                        "source": "reddit",
                        "source_url": f"https://reddit.com{p.get('permalink', '')}",
                        "poster": p.get("author"),
                    })
            except Exception:
                continue
    return results


async def scan_fiverr_stub() -> List[Dict[str, Any]]:
    """Fiverr does not permit scraping. Return curated realistic samples."""
    return [
        {
            "title": "Need someone to extract 5000 product listings from Shopify store to CSV",
            "description": "I run a competitor analysis service. I need someone to build a scraper that pulls product name, price, description, images and stock status from a Shopify store I'll provide. Output should be a clean CSV. Recurring weekly work.",
            "source": "fiverr",
            "source_url": "https://fiverr.com/example/scraper-gig",
            "poster": "shopify_analyst",
        },
        {
            "title": "Automate my Instagram DM responses using ChatGPT",
            "description": "I want a bot that reads incoming Instagram DMs, uses GPT-4 to draft a friendly reply based on my brand voice, and lets me approve before sending. Need dashboard for message history.",
            "source": "fiverr",
            "source_url": "https://fiverr.com/example/ig-bot",
            "poster": "influencer_x",
        },
        {
            "title": "Convert 200 PDF invoices to structured Excel report",
            "description": "I have 200 PDF supplier invoices. Need each parsed for date, vendor, line items, totals, tax and output to a single Excel file with sheets per vendor.",
            "source": "fiverr",
            "source_url": "https://fiverr.com/example/pdf-invoice",
            "poster": "smallbiz_owner",
        },
    ]


async def scan_upwork_stub() -> List[Dict[str, Any]]:
    """Upwork has RSS but requires auth. Return realistic samples."""
    return [
        {
            "title": "Build a lead-generation bot that finds SaaS founders on LinkedIn",
            "description": "Need a bot to search LinkedIn for SaaS founders in specific niches, extract profile info, and export to Google Sheets. Must run daily.",
            "source": "upwork",
            "source_url": "https://upwork.com/example/lead-bot",
            "poster": "growth_agency",
        },
        {
            "title": "Automate weekly SEO reports from Google Search Console + Ahrefs",
            "description": "Pull data from GSC API and Ahrefs API, combine into a branded PDF report, email to clients every Monday.",
            "source": "upwork",
            "source_url": "https://upwork.com/example/seo-report",
            "poster": "seo_agency",
        },
    ]


async def scan_all(sources: List[str], subreddits: List[str] = None, limit: int = 10) -> List[Dict[str, Any]]:
    all_results = []
    if "reddit" in sources:
        all_results.extend(await scan_reddit(subreddits, limit))
    if "fiverr" in sources:
        all_results.extend(await scan_fiverr_stub())
    if "upwork" in sources:
        all_results.extend(await scan_upwork_stub())
    return all_results
