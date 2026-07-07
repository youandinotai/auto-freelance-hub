"""Pydantic models for the Autonomize platform."""
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Literal
from datetime import datetime, timezone
import uuid


def _uid() -> str:
    return str(uuid.uuid4())


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------- Auth ----------
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    id: str
    email: str
    name: Optional[str] = None


class AuthToken(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


# ---------- Opportunities ----------
SourceType = Literal["reddit", "fiverr", "upwork", "manual", "other"]
OpportunityStatus = Literal["new", "approved", "rejected", "contacted", "sold"]
DemoType = Literal["code", "text", "mockup", "video"]


class OpportunityBase(BaseModel):
    title: str
    description: str
    source: SourceType = "manual"
    source_url: Optional[str] = None
    poster: Optional[str] = None
    estimated_value: Optional[float] = None


class OpportunityCreate(OpportunityBase):
    pass


class Opportunity(OpportunityBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=_uid)
    automation_score: int = 0  # 0-100
    automation_type: Optional[str] = None
    automation_reasoning: Optional[str] = None
    suggested_tools: List[str] = Field(default_factory=list)
    time_estimate_hours: Optional[float] = None
    status: OpportunityStatus = "new"
    detected_at: str = Field(default_factory=_now)
    updated_at: str = Field(default_factory=_now)


class OpportunityUpdate(BaseModel):
    status: Optional[OpportunityStatus] = None
    estimated_value: Optional[float] = None
    automation_score: Optional[int] = None


class OpportunityAnalyzeRequest(BaseModel):
    title: str
    description: str


class OpportunityAnalyzeResponse(BaseModel):
    automation_score: int
    automation_type: str
    reasoning: str
    suggested_tools: List[str]
    time_estimate_hours: float
    recommended_price_usd: float


# ---------- Demos ----------
class DemoCreateRequest(BaseModel):
    opportunity_id: str
    demo_type: DemoType = "code"


class Demo(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=_uid)
    opportunity_id: str
    demo_type: DemoType
    title: str
    content: str
    language: Optional[str] = None
    created_at: str = Field(default_factory=_now)


# ---------- Outreach ----------
OutreachStatus = Literal["draft", "sent", "replied", "converted", "declined"]


class OutreachCreateRequest(BaseModel):
    opportunity_id: str
    tone: Optional[str] = "professional"  # professional, friendly, direct


class OutreachUpdate(BaseModel):
    status: Optional[OutreachStatus] = None
    message: Optional[str] = None


class OutreachMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=_uid)
    opportunity_id: str
    message: str
    tone: str = "professional"
    status: OutreachStatus = "draft"
    created_at: str = Field(default_factory=_now)
    sent_at: Optional[str] = None


# ---------- Payments ----------
PaymentType = Literal["cashapp", "paypal", "other"]


class PaymentMethodCreate(BaseModel):
    type: PaymentType
    handle: str
    qr_image_base64: Optional[str] = None  # data URL
    is_default: bool = False


class PaymentMethod(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=_uid)
    type: PaymentType
    handle: str
    qr_image_base64: Optional[str] = None
    is_default: bool = False
    created_at: str = Field(default_factory=_now)


# ---------- Settings ----------
class SettingsUpdate(BaseModel):
    telegram_bot_token: Optional[str] = None
    telegram_chat_id: Optional[str] = None
    default_model: Optional[str] = None
    default_provider: Optional[str] = None


class Settings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = "singleton"
    telegram_bot_token: Optional[str] = None
    telegram_chat_id: Optional[str] = None
    default_model: str = "claude-sonnet-4-5-20250929"
    default_provider: str = "anthropic"


# ---------- Scanning ----------
class ScanRequest(BaseModel):
    source: SourceType = "reddit"
    subreddits: Optional[List[str]] = None
    limit: int = 10


class ScanResult(BaseModel):
    scanned: int
    detected: int
    opportunities: List[Opportunity]


# ---------- Analytics ----------
class AnalyticsSummary(BaseModel):
    total_opportunities: int
    new_count: int
    approved_count: int
    contacted_count: int
    sold_count: int
    rejected_count: int
    total_revenue: float
    avg_automation_score: float
    top_source: Optional[str] = None
    by_status: dict
    by_source: dict
    timeline: List[dict]  # [{date, count}]
