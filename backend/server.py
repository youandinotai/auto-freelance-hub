"""FastAPI application: Automation Opportunity Scanner + Command Center."""
import os
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, Depends, HTTPException, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from models import (
    UserCreate, UserLogin, UserPublic, AuthToken,
    Opportunity, OpportunityCreate, OpportunityUpdate,
    OpportunityAnalyzeRequest, OpportunityAnalyzeResponse,
    Demo, DemoCreateRequest,
    OutreachMessage, OutreachCreateRequest, OutreachUpdate,
    PaymentMethod, PaymentMethodCreate,
    Settings, SettingsUpdate,
    ScanRequest, ScanResult,
    AnalyticsSummary,
)
from auth import hash_password, verify_password, create_access_token, get_current_user
import llm_service
import llm_router
import scanners
import telegram_bot
import swarm_client
import mcp_memory

# --- DB ---
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# --- App ---
app = FastAPI(title="Automation Command Center API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
log = logging.getLogger("app")


# ---------- Helpers ----------
def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _mongo_doc(model_obj) -> dict:
    d = model_obj.model_dump()
    return d


# ---------- Health ----------
@api.get("/")
async def root():
    return {"message": "Automation Command Center API", "status": "online"}


@api.get("/health")
async def health():
    try:
        await db.command("ping")
        return {
            "ok": True,
            "db": "connected",
            "llm": llm_router.status(),
            "swarm": swarm_client.status(),
            "mcp": mcp_memory.status(),
        }
    except Exception as e:
        return {"ok": False, "error": str(e)}


# ---------- Mission Control Widget (public/no auth for cross-origin widget) ----------
@api.get("/widget/summary")
async def widget_summary():
    """Public read-only endpoint consumed by antigravity-dashboard (Cloudflare Pages)."""
    from datetime import timedelta
    now = datetime.now(timezone.utc)
    day_start = (now - timedelta(days=1)).isoformat()
    week_start = (now - timedelta(days=7)).isoformat()

    total_today = await db.opportunities.count_documents({"detected_at": {"$gte": day_start}})
    total_week = await db.opportunities.count_documents({"detected_at": {"$gte": week_start}})
    total_all = await db.opportunities.count_documents({})
    sold = await db.opportunities.count_documents({"status": "sold"})
    contacted = await db.opportunities.count_documents({"status": "contacted"})
    conversion_rate = (sold / contacted * 100) if contacted else 0

    # Top platforms
    pipeline = [
        {"$group": {"_id": "$source", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 5},
    ]
    top = []
    async for doc in db.opportunities.aggregate(pipeline):
        top.append({"platform": doc["_id"], "count": doc["count"]})

    last_scan = await db.opportunities.find_one({}, {"_id": 0, "detected_at": 1}, sort=[("detected_at", -1)])

    return {
        "source": "freelance_scanner_bpa",
        "total_leads_today": total_today,
        "total_leads_week": total_week,
        "total_leads_all_time": total_all,
        "conversion_rate": round(conversion_rate, 2),
        "active_scans_count": 0,  # scans are synchronous currently
        "top_platforms": top,
        "last_scan_time": (last_scan or {}).get("detected_at"),
        "generated_at": now.isoformat(),
    }


# ---------- Auth ----------
@api.post("/auth/register", response_model=AuthToken)
async def register(payload: UserCreate):
    existing = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = f"u_{os.urandom(6).hex()}"
    doc = {
        "id": user_id,
        "email": payload.email.lower(),
        "name": payload.name,
        "password_hash": hash_password(payload.password),
        "created_at": _now_iso(),
    }
    await db.users.insert_one(doc)
    token = create_access_token(user_id, payload.email.lower())
    return AuthToken(
        access_token=token,
        user=UserPublic(id=user_id, email=payload.email.lower(), name=payload.name),
    )


@api.post("/auth/login", response_model=AuthToken)
async def login(payload: UserLogin):
    user = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], user["email"])
    return AuthToken(
        access_token=token,
        user=UserPublic(id=user["id"], email=user["email"], name=user.get("name")),
    )


@api.get("/auth/me", response_model=UserPublic)
async def me(current=Depends(get_current_user)):
    user = await db.users.find_one({"id": current["id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return UserPublic(id=user["id"], email=user["email"], name=user.get("name"))


# ---------- Opportunities ----------
@api.get("/opportunities", response_model=List[Opportunity])
async def list_opportunities(
    status: Optional[str] = None,
    source: Optional[str] = None,
    min_score: int = 0,
    limit: int = 200,
    current=Depends(get_current_user),
):
    q = {}
    if status:
        q["status"] = status
    if source:
        q["source"] = source
    if min_score:
        q["automation_score"] = {"$gte": int(min_score)}
    docs = await db.opportunities.find(q, {"_id": 0}).sort("detected_at", -1).to_list(limit)
    return docs


@api.get("/opportunities/{opp_id}", response_model=Opportunity)
async def get_opportunity(opp_id: str, current=Depends(get_current_user)):
    doc = await db.opportunities.find_one({"id": opp_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return doc


@api.post("/opportunities", response_model=Opportunity)
async def create_opportunity(payload: OpportunityCreate, current=Depends(get_current_user)):
    # Analyze upon creation
    analysis = await llm_service.analyze_opportunity(payload.title, payload.description)
    opp = Opportunity(
        **payload.model_dump(),
        automation_score=analysis["automation_score"],
        automation_type=analysis["automation_type"],
        automation_reasoning=analysis["reasoning"],
        suggested_tools=analysis["suggested_tools"],
        time_estimate_hours=analysis["time_estimate_hours"],
    )
    if not opp.estimated_value:
        opp.estimated_value = analysis["recommended_price_usd"]
    doc = _mongo_doc(opp)
    await db.opportunities.insert_one(doc)
    doc.pop("_id", None)
    # ecosystem hooks (fire and forget, env-gated)
    try:
        await telegram_bot.notify_new_opportunity(db, doc)
    except Exception as e:
        log.warning(f"telegram notify failed: {e}")
    try:
        await mcp_memory.upsert_opportunity(doc)
    except Exception as e:
        log.warning(f"mcp upsert failed: {e}")
    try:
        await swarm_client.create_task(
            title=doc["title"],
            description=doc["description"][:500],
            meta={
                "opportunity_id": doc["id"],
                "source": doc.get("source"),
                "automation_score": doc.get("automation_score"),
                "revenue_source": "freelance_scanner_bpa",
            },
        )
    except Exception as e:
        log.warning(f"swarm create-task failed: {e}")
    return doc


@api.patch("/opportunities/{opp_id}", response_model=Opportunity)
async def update_opportunity(opp_id: str, payload: OpportunityUpdate, current=Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    updates["updated_at"] = _now_iso()
    await db.opportunities.update_one({"id": opp_id}, {"$set": updates})
    doc = await db.opportunities.find_one({"id": opp_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return doc


@api.delete("/opportunities/{opp_id}")
async def delete_opportunity(opp_id: str, current=Depends(get_current_user)):
    res = await db.opportunities.delete_one({"id": opp_id})
    return {"deleted": res.deleted_count}


@api.post("/opportunities/analyze", response_model=OpportunityAnalyzeResponse)
async def analyze_opportunity_endpoint(payload: OpportunityAnalyzeRequest, current=Depends(get_current_user)):
    analysis = await llm_service.analyze_opportunity(payload.title, payload.description)
    return OpportunityAnalyzeResponse(**analysis)


# ---------- Scanning ----------
@api.post("/scan", response_model=ScanResult)
async def scan(payload: ScanRequest, current=Depends(get_current_user)):
    sources = [payload.source] if payload.source != "other" else ["reddit", "fiverr", "upwork"]
    raw_items = await scanners.scan_all(sources, payload.subreddits, payload.limit)

    detected: List[dict] = []
    for item in raw_items:
        # Dedup by source_url or title
        existing = await db.opportunities.find_one(
            {"$or": [{"source_url": item.get("source_url")}, {"title": item.get("title")}]},
            {"_id": 0}
        )
        if existing:
            continue
        analysis = await llm_service.analyze_opportunity(item["title"], item["description"])
        opp = Opportunity(
            title=item["title"],
            description=item["description"],
            source=item.get("source", "manual"),
            source_url=item.get("source_url"),
            poster=item.get("poster"),
            automation_score=analysis["automation_score"],
            automation_type=analysis["automation_type"],
            automation_reasoning=analysis["reasoning"],
            suggested_tools=analysis["suggested_tools"],
            time_estimate_hours=analysis["time_estimate_hours"],
            estimated_value=analysis["recommended_price_usd"],
        )
        doc = _mongo_doc(opp)
        await db.opportunities.insert_one(doc)
        doc.pop("_id", None)
        detected.append(doc)
        try:
            await telegram_bot.notify_new_opportunity(db, doc)
        except Exception:
            pass
        try:
            await mcp_memory.upsert_opportunity(doc)
        except Exception:
            pass
        try:
            await swarm_client.create_task(
                title=doc["title"],
                description=doc["description"][:500],
                meta={
                    "opportunity_id": doc["id"],
                    "source": doc.get("source"),
                    "automation_score": doc.get("automation_score"),
                    "revenue_source": "freelance_scanner_bpa",
                },
            )
        except Exception:
            pass

    return ScanResult(scanned=len(raw_items), detected=len(detected), opportunities=detected)


@api.post("/scan/quick")
async def quick_scan(current=Depends(get_current_user)):
    """One-click scan of Reddit + curated Fiverr/Upwork samples."""
    sources = ["reddit", "fiverr", "upwork"]
    raw_items = await scanners.scan_all(sources, None, 8)
    detected: List[dict] = []
    for item in raw_items[:15]:  # cap
        existing = await db.opportunities.find_one(
            {"$or": [{"source_url": item.get("source_url")}, {"title": item.get("title")}]},
            {"_id": 0}
        )
        if existing:
            continue
        analysis = await llm_service.analyze_opportunity(item["title"], item["description"])
        opp = Opportunity(
            title=item["title"],
            description=item["description"],
            source=item.get("source", "manual"),
            source_url=item.get("source_url"),
            poster=item.get("poster"),
            automation_score=analysis["automation_score"],
            automation_type=analysis["automation_type"],
            automation_reasoning=analysis["reasoning"],
            suggested_tools=analysis["suggested_tools"],
            time_estimate_hours=analysis["time_estimate_hours"],
            estimated_value=analysis["recommended_price_usd"],
        )
        doc = _mongo_doc(opp)
        await db.opportunities.insert_one(doc)
        doc.pop("_id", None)
        detected.append(doc)
        try:
            await telegram_bot.notify_new_opportunity(db, doc)
        except Exception:
            pass
        try:
            await mcp_memory.upsert_opportunity(doc)
        except Exception:
            pass
        try:
            await swarm_client.create_task(
                title=doc["title"],
                description=doc["description"][:500],
                meta={"opportunity_id": doc["id"], "revenue_source": "freelance_scanner_bpa"},
            )
        except Exception:
            pass
    return {"scanned": len(raw_items), "detected": len(detected), "opportunities": detected}


# ---------- Demos ----------
@api.post("/demos", response_model=Demo)
async def create_demo(payload: DemoCreateRequest, current=Depends(get_current_user)):
    opp = await db.opportunities.find_one({"id": payload.opportunity_id}, {"_id": 0})
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    result = await llm_service.generate_demo(
        opp["title"], opp["description"], payload.demo_type, opp.get("automation_type", "")
    )
    demo = Demo(
        opportunity_id=payload.opportunity_id,
        demo_type=payload.demo_type,
        title=result["title"],
        content=result["content"],
        language=result.get("language"),
    )
    doc = _mongo_doc(demo)
    await db.demos.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.get("/demos", response_model=List[Demo])
async def list_demos(opportunity_id: Optional[str] = None, current=Depends(get_current_user)):
    q = {}
    if opportunity_id:
        q["opportunity_id"] = opportunity_id
    docs = await db.demos.find(q, {"_id": 0}).sort("created_at", -1).to_list(100)
    return docs


@api.delete("/demos/{demo_id}")
async def delete_demo(demo_id: str, current=Depends(get_current_user)):
    r = await db.demos.delete_one({"id": demo_id})
    return {"deleted": r.deleted_count}


# ---------- Outreach ----------
@api.post("/outreach", response_model=OutreachMessage)
async def create_outreach(payload: OutreachCreateRequest, current=Depends(get_current_user)):
    opp = await db.opportunities.find_one({"id": payload.opportunity_id}, {"_id": 0})
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    # Try to fetch similar past outreach as style context (best-effort)
    similar = []
    try:
        hits = await mcp_memory.find_similar(opp["title"], collection=None, top_k=3)
        for h in hits:
            pl = (h or {}).get("payload") or {}
            if pl.get("opportunity_id"):
                pass  # placeholder — full text isn't stored in Qdrant; hook available for future embed store
    except Exception:
        pass
    message = await llm_service.generate_outreach(
        opp["title"], opp["description"], payload.tone or "professional",
        opp.get("suggested_tools", []), similar_examples=similar,
    )
    om = OutreachMessage(
        opportunity_id=payload.opportunity_id,
        message=message,
        tone=payload.tone or "professional",
    )
    doc = _mongo_doc(om)
    await db.outreach.insert_one(doc)
    doc.pop("_id", None)
    try:
        await mcp_memory.upsert_outreach(doc)
    except Exception as e:
        log.warning(f"mcp outreach upsert failed: {e}")
    return doc


@api.get("/outreach", response_model=List[OutreachMessage])
async def list_outreach(opportunity_id: Optional[str] = None, status: Optional[str] = None, current=Depends(get_current_user)):
    q = {}
    if opportunity_id:
        q["opportunity_id"] = opportunity_id
    if status:
        q["status"] = status
    docs = await db.outreach.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


@api.patch("/outreach/{outreach_id}", response_model=OutreachMessage)
async def update_outreach(outreach_id: str, payload: OutreachUpdate, current=Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if payload.status == "sent":
        updates["sent_at"] = _now_iso()
        # Mark the opportunity as contacted
        om = await db.outreach.find_one({"id": outreach_id}, {"_id": 0})
        if om:
            await db.opportunities.update_one(
                {"id": om["opportunity_id"]},
                {"$set": {"status": "contacted", "updated_at": _now_iso()}}
            )
            try:
                await swarm_client.kanban_sync(
                    task_id=om["opportunity_id"], status="contacted",
                    meta={"revenue_source": "freelance_scanner_bpa"},
                )
            except Exception:
                pass
    if payload.status == "converted":
        om = await db.outreach.find_one({"id": outreach_id}, {"_id": 0})
        if om:
            await db.opportunities.update_one(
                {"id": om["opportunity_id"]},
                {"$set": {"status": "sold", "updated_at": _now_iso()}}
            )
            try:
                await swarm_client.kanban_sync(
                    task_id=om["opportunity_id"], status="sold",
                    meta={"revenue_source": "freelance_scanner_bpa"},
                )
            except Exception:
                pass
    await db.outreach.update_one({"id": outreach_id}, {"$set": updates})
    doc = await db.outreach.find_one({"id": outreach_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return doc


# ---------- Payments ----------
@api.get("/payments", response_model=List[PaymentMethod])
async def list_payments(current=Depends(get_current_user)):
    docs = await db.payments.find({}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return docs


@api.post("/payments", response_model=PaymentMethod)
async def create_payment(payload: PaymentMethodCreate, current=Depends(get_current_user)):
    if payload.is_default:
        await db.payments.update_many({}, {"$set": {"is_default": False}})
    pm = PaymentMethod(**payload.model_dump())
    doc = _mongo_doc(pm)
    await db.payments.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/payments/{pid}")
async def delete_payment(pid: str, current=Depends(get_current_user)):
    r = await db.payments.delete_one({"id": pid})
    return {"deleted": r.deleted_count}


# ---------- Settings ----------
@api.get("/settings", response_model=Settings)
async def get_settings(current=Depends(get_current_user)):
    doc = await db.settings.find_one({"id": "singleton"}, {"_id": 0})
    if not doc:
        doc = Settings().model_dump()
        await db.settings.insert_one(doc)
        doc.pop("_id", None)
    return doc


@api.patch("/settings", response_model=Settings)
async def update_settings(payload: SettingsUpdate, current=Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    await db.settings.update_one({"id": "singleton"}, {"$set": updates}, upsert=True)
    doc = await db.settings.find_one({"id": "singleton"}, {"_id": 0})
    return doc


# ---------- Telegram ----------
@api.post("/telegram/webhook")
async def telegram_webhook(update: dict = Body(...)):
    """Public endpoint — Telegram calls this."""
    try:
        await telegram_bot.handle_update(update, db)
    except Exception as e:
        log.warning(f"telegram webhook error: {e}")
    return {"ok": True}


@api.post("/telegram/test")
async def telegram_test(current=Depends(get_current_user)):
    settings = await db.settings.find_one({"id": "singleton"}, {"_id": 0}) or {}
    token = settings.get("telegram_bot_token") or os.environ.get("TELEGRAM_BOT_TOKEN", "")
    chat_id = settings.get("telegram_chat_id", "")
    if not token or not chat_id:
        raise HTTPException(status_code=400, detail="Telegram not configured. Add bot token and start a chat with /start.")
    r = await telegram_bot.send_message(token, chat_id, "*Test message from Automation Command Center.*")
    return r


# ---------- Analytics ----------
@api.get("/analytics/summary", response_model=AnalyticsSummary)
async def analytics_summary(current=Depends(get_current_user)):
    all_opps = await db.opportunities.find({}, {"_id": 0}).to_list(5000)
    total = len(all_opps)
    by_status: dict = {}
    by_source: dict = {}
    total_revenue = 0.0
    score_sum = 0
    for o in all_opps:
        s = o.get("status", "new")
        by_status[s] = by_status.get(s, 0) + 1
        src = o.get("source", "manual")
        by_source[src] = by_source.get(src, 0) + 1
        score_sum += o.get("automation_score", 0) or 0
        if s == "sold":
            total_revenue += float(o.get("estimated_value") or 0)

    # timeline: last 14 days count
    from collections import defaultdict
    day_counts = defaultdict(int)
    for o in all_opps:
        d = (o.get("detected_at") or "")[:10]
        if d:
            day_counts[d] += 1
    timeline = [{"date": k, "count": v} for k, v in sorted(day_counts.items())][-14:]

    top_source = max(by_source, key=by_source.get) if by_source else None

    return AnalyticsSummary(
        total_opportunities=total,
        new_count=by_status.get("new", 0),
        approved_count=by_status.get("approved", 0),
        contacted_count=by_status.get("contacted", 0),
        sold_count=by_status.get("sold", 0),
        rejected_count=by_status.get("rejected", 0),
        total_revenue=total_revenue,
        avg_automation_score=(score_sum / total) if total else 0,
        top_source=top_source,
        by_status=by_status,
        by_source=by_source,
        timeline=timeline,
    )


# ---------- Register routes ----------
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_ecosystem():
    try:
        await mcp_memory.ensure_collections()
    except Exception as e:
        log.warning(f"mcp startup skipped: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
