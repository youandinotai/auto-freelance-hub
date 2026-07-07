"""Telegram bot integration (webhook + notifications)."""
import os
import httpx
from typing import Optional

TELEGRAM_API = "https://api.telegram.org"


async def get_token(db) -> Optional[str]:
    settings = await db.settings.find_one({"id": "singleton"}, {"_id": 0})
    token = (settings or {}).get("telegram_bot_token") or os.environ.get("TELEGRAM_BOT_TOKEN") or ""
    return token or None


async def send_message(token: str, chat_id: str, text: str, parse_mode: str = "Markdown") -> dict:
    if not token or not chat_id:
        return {"ok": False, "error": "Missing token or chat_id"}
    url = f"{TELEGRAM_API}/bot{token}/sendMessage"
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            r = await client.post(url, json={
                "chat_id": chat_id,
                "text": text,
                "parse_mode": parse_mode,
                "disable_web_page_preview": True,
            })
            return r.json()
        except Exception as e:
            return {"ok": False, "error": str(e)}


async def set_webhook(token: str, webhook_url: str) -> dict:
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(f"{TELEGRAM_API}/bot{token}/setWebhook", json={"url": webhook_url})
        return r.json()


async def handle_update(update: dict, db) -> Optional[dict]:
    """Handle incoming Telegram update (webhook)."""
    message = update.get("message") or {}
    text = (message.get("text") or "").strip()
    chat = message.get("chat") or {}
    chat_id = str(chat.get("id", ""))
    if not chat_id or not text:
        return None

    token = await get_token(db)
    if not token:
        return None

    reply: str
    if text.startswith("/start"):
        # Store the chat id in settings so notifications can be delivered
        await db.settings.update_one(
            {"id": "singleton"},
            {"$set": {"telegram_chat_id": chat_id}},
            upsert=True,
        )
        reply = (
            "*Automation Command Center linked.*\n\n"
            "You will now receive high-value opportunity alerts here.\n\n"
            "Commands:\n"
            "/opportunities — list newest opportunities\n"
            "/stats — quick analytics\n"
            "/approve `<id>` — approve an opportunity\n"
            "/reject `<id>` — reject an opportunity"
        )
    elif text.startswith("/opportunities"):
        cursor = db.opportunities.find({"status": "new"}, {"_id": 0}).sort("detected_at", -1).limit(5)
        items = await cursor.to_list(length=5)
        if not items:
            reply = "No new opportunities."
        else:
            lines = ["*Top opportunities:*"]
            for o in items:
                lines.append(
                    f"`{o['id'][:8]}` — *{o['title'][:80]}* (score `{o.get('automation_score',0)}`)"
                )
            reply = "\n".join(lines)
    elif text.startswith("/stats"):
        total = await db.opportunities.count_documents({})
        new_c = await db.opportunities.count_documents({"status": "new"})
        contacted = await db.opportunities.count_documents({"status": "contacted"})
        sold = await db.opportunities.count_documents({"status": "sold"})
        reply = (
            f"*Analytics Snapshot*\n\n"
            f"Total: `{total}`\n"
            f"New: `{new_c}`\n"
            f"Contacted: `{contacted}`\n"
            f"Sold: `{sold}`"
        )
    elif text.startswith("/approve"):
        parts = text.split()
        if len(parts) < 2:
            reply = "Usage: `/approve <id-prefix>`"
        else:
            prefix = parts[1]
            doc = await db.opportunities.find_one({"id": {"$regex": f"^{prefix}"}}, {"_id": 0})
            if not doc:
                reply = f"No opportunity found starting with `{prefix}`."
            else:
                await db.opportunities.update_one({"id": doc["id"]}, {"$set": {"status": "approved"}})
                reply = f"Approved: *{doc['title'][:80]}*"
    elif text.startswith("/reject"):
        parts = text.split()
        if len(parts) < 2:
            reply = "Usage: `/reject <id-prefix>`"
        else:
            prefix = parts[1]
            doc = await db.opportunities.find_one({"id": {"$regex": f"^{prefix}"}}, {"_id": 0})
            if not doc:
                reply = f"No opportunity found starting with `{prefix}`."
            else:
                await db.opportunities.update_one({"id": doc["id"]}, {"$set": {"status": "rejected"}})
                reply = f"Rejected: *{doc['title'][:80]}*"
    else:
        reply = "Unknown command. Try /opportunities /stats /approve /reject"

    return await send_message(token, chat_id, reply)


async def notify_new_opportunity(db, opportunity: dict):
    """Push notification to linked Telegram chat if score is high."""
    token = await get_token(db)
    settings = await db.settings.find_one({"id": "singleton"}, {"_id": 0}) or {}
    chat_id = settings.get("telegram_chat_id")
    if not token or not chat_id:
        return
    if (opportunity.get("automation_score") or 0) < 70:
        return
    text = (
        f"*High-value opportunity detected*\n\n"
        f"*{opportunity['title'][:120]}*\n"
        f"Source: `{opportunity.get('source','?')}`\n"
        f"Automation Score: `{opportunity.get('automation_score',0)}/100`\n"
        f"Type: `{opportunity.get('automation_type','?')}`\n"
        f"ID: `{opportunity['id'][:8]}`\n\n"
        f"Approve with `/approve {opportunity['id'][:8]}`"
    )
    await send_message(token, chat_id, text)
