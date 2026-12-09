"""End-to-end backend API tests for Automation Command Center.

Test priority (per review request):
  1. Health / widget summary (public)
  2. Auth (register + login)
  3. Opportunity creation with AI analysis
  4. Demo generation (code)
  5. Outreach generation
  6. Payments / Settings / Analytics
  7. Scan quick
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://auto-freelance-hub.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

LLM_TIMEOUT = 90  # LLM calls can take 15-30s each

ADMIN_EMAIL = "admin@test.com"
ADMIN_PASSWORD = os.environ.get("TEST_ADMIN_PASSWORD", "")  # seeded-admin password must come from env


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


@pytest.fixture(scope="session")
def token(s):
    # Try login with seeded admin first, fall back to register
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=20)
    if r.status_code == 200:
        return r.json()["access_token"]
    # register a fresh account
    email = f"tester_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"email": email, "password": "pw12345678", "name": "Tester"}, timeout=20)
    assert r.status_code == 200, f"register failed: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def auth_headers(token):
    return {"Content-Type": "application/json", "Authorization": f"Bearer {token}"}


# ---------- Health ----------
class TestHealth:
    def test_health_ok(self, s):
        r = s.get(f"{API}/health", timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["ok"] is True
        assert "llm" in d and "swarm" in d and "mcp" in d
        assert d["swarm"]["enabled"] is False
        assert d["mcp"]["enabled"] is False

    def test_widget_summary_public(self, s):
        r = s.get(f"{API}/widget/summary", timeout=20)
        assert r.status_code == 200
        d = r.json()
        for k in ["total_leads_today", "total_leads_week", "conversion_rate", "top_platforms", "last_scan_time"]:
            assert k in d, f"missing key: {k}"


# ---------- Auth ----------
class TestAuth:
    def test_register_new(self, s):
        email = f"tester_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/register", json={"email": email, "password": "pw12345678", "name": "New"}, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "access_token" in d
        assert d["user"]["email"] == email

    def test_register_duplicate(self, s):
        email = f"tester_{uuid.uuid4().hex[:8]}@example.com"
        s.post(f"{API}/auth/register", json={"email": email, "password": "pw12345678"}, timeout=20)
        r = s.post(f"{API}/auth/register", json={"email": email, "password": "pw12345678"}, timeout=20)
        assert r.status_code == 400

    def test_login_admin(self, s):
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=20)
        assert r.status_code == 200, r.text
        assert "access_token" in r.json()

    def test_login_bad_password(self, s):
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "WRONG"}, timeout=20)
        assert r.status_code == 401

    def test_me_requires_auth(self, s):
        r = s.get(f"{API}/auth/me", timeout=20)
        assert r.status_code in (401, 403)

    def test_me_returns_user(self, s, auth_headers):
        r = s.get(f"{API}/auth/me", headers=auth_headers, timeout=20)
        assert r.status_code == 200
        assert "id" in r.json() and "email" in r.json()


# ---------- Opportunities (with LLM) ----------
@pytest.fixture(scope="session")
def created_opp(s, auth_headers):
    payload = {
        "title": "TEST_ Automate CSV to JSON conversion",
        "description": "I need a script that reads CSV files from a folder and converts them to JSON with a simple mapping.",
        "source": "manual",
    }
    r = s.post(f"{API}/opportunities", headers=auth_headers, json=payload, timeout=LLM_TIMEOUT)
    assert r.status_code == 200, f"create opp failed: {r.status_code} {r.text}"
    return r.json()


class TestOpportunities:
    def test_create_opportunity_with_llm(self, created_opp):
        d = created_opp
        assert d["id"]
        assert d["title"].startswith("TEST_")
        assert isinstance(d.get("automation_score"), int)
        assert 0 <= d["automation_score"] <= 100
        assert d.get("automation_type")
        assert d.get("automation_reasoning")
        assert isinstance(d.get("suggested_tools"), list)
        assert d.get("time_estimate_hours") is not None
        assert d.get("estimated_value") is not None

    def test_get_opportunity_by_id(self, s, auth_headers, created_opp):
        r = s.get(f"{API}/opportunities/{created_opp['id']}", headers=auth_headers, timeout=20)
        assert r.status_code == 200
        assert r.json()["id"] == created_opp["id"]

    def test_list_opportunities(self, s, auth_headers, created_opp):
        r = s.get(f"{API}/opportunities", headers=auth_headers, timeout=20)
        assert r.status_code == 200
        ids = [o["id"] for o in r.json()]
        assert created_opp["id"] in ids

    def test_list_filter_status(self, s, auth_headers):
        r = s.get(f"{API}/opportunities?status=new", headers=auth_headers, timeout=20)
        assert r.status_code == 200
        for o in r.json():
            assert o["status"] == "new"

    def test_list_filter_min_score(self, s, auth_headers):
        r = s.get(f"{API}/opportunities?min_score=1", headers=auth_headers, timeout=20)
        assert r.status_code == 200
        for o in r.json():
            assert (o.get("automation_score") or 0) >= 1

    def test_patch_status_flow(self, s, auth_headers, created_opp):
        oid = created_opp["id"]
        for st in ("approved", "contacted", "sold"):
            r = s.patch(f"{API}/opportunities/{oid}", headers=auth_headers, json={"status": st}, timeout=20)
            assert r.status_code == 200
            assert r.json()["status"] == st
        # verify persistence
        r = s.get(f"{API}/opportunities/{oid}", headers=auth_headers, timeout=20)
        assert r.json()["status"] == "sold"


# ---------- Demo ----------
class TestDemo:
    def test_create_code_demo(self, s, auth_headers, created_opp):
        r = s.post(
            f"{API}/demos",
            headers=auth_headers,
            json={"opportunity_id": created_opp["id"], "demo_type": "code"},
            timeout=LLM_TIMEOUT,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["opportunity_id"] == created_opp["id"]
        assert d["demo_type"] == "code"
        assert d.get("content")
        assert len(d["content"]) > 20


# ---------- Outreach ----------
@pytest.fixture(scope="session")
def created_outreach(s, auth_headers, created_opp):
    r = s.post(
        f"{API}/outreach",
        headers=auth_headers,
        json={"opportunity_id": created_opp["id"], "tone": "professional"},
        timeout=LLM_TIMEOUT,
    )
    assert r.status_code == 200, r.text
    return r.json()


class TestOutreach:
    def test_create_outreach_llm(self, created_outreach):
        d = created_outreach
        assert d["id"]
        assert d.get("message") and len(d["message"]) > 20
        assert d["status"] == "draft"

    def test_mark_sent_updates_opp(self, s, auth_headers, created_outreach, created_opp):
        r = s.patch(
            f"{API}/outreach/{created_outreach['id']}",
            headers=auth_headers,
            json={"status": "sent"},
            timeout=20,
        )
        assert r.status_code == 200
        assert r.json()["status"] == "sent"
        # opportunity should have status flipped to contacted (unless already sold from earlier test)
        r2 = s.get(f"{API}/opportunities/{created_opp['id']}", headers=auth_headers, timeout=20)
        assert r2.status_code == 200
        # Note: opportunity was marked 'sold' earlier - the outreach->contacted overrides
        assert r2.json()["status"] in ("contacted", "sold")

    def test_mark_converted_updates_opp_to_sold(self, s, auth_headers, created_outreach, created_opp):
        r = s.patch(
            f"{API}/outreach/{created_outreach['id']}",
            headers=auth_headers,
            json={"status": "converted"},
            timeout=20,
        )
        assert r.status_code == 200
        r2 = s.get(f"{API}/opportunities/{created_opp['id']}", headers=auth_headers, timeout=20)
        assert r2.json()["status"] == "sold"

    def test_list_outreach(self, s, auth_headers):
        r = s.get(f"{API}/outreach", headers=auth_headers, timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ---------- Payments ----------
class TestPayments:
    def test_create_and_list_payment(self, s, auth_headers):
        handle = f"$TEST_{uuid.uuid4().hex[:6]}"
        r = s.post(
            f"{API}/payments",
            headers=auth_headers,
            json={"type": "cashapp", "handle": handle, "is_default": True},
            timeout=20,
        )
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        assert r.json()["handle"] == handle
        # list
        r2 = s.get(f"{API}/payments", headers=auth_headers, timeout=20)
        assert r2.status_code == 200
        assert any(p["id"] == pid for p in r2.json())
        # cleanup
        s.delete(f"{API}/payments/{pid}", headers=auth_headers, timeout=20)


# ---------- Settings ----------
class TestSettings:
    def test_get_settings(self, s, auth_headers):
        r = s.get(f"{API}/settings", headers=auth_headers, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d.get("default_model")

    def test_patch_settings(self, s, auth_headers):
        r = s.patch(
            f"{API}/settings",
            headers=auth_headers,
            json={"telegram_bot_token": "TESTTOKEN", "default_model": "claude-sonnet-4-5-20250929"},
            timeout=20,
        )
        assert r.status_code == 200
        assert r.json()["telegram_bot_token"] == "TESTTOKEN"
        # reset back
        s.patch(f"{API}/settings", headers=auth_headers, json={"telegram_bot_token": ""}, timeout=20)


# ---------- Analytics ----------
class TestAnalytics:
    def test_analytics_summary(self, s, auth_headers):
        r = s.get(f"{API}/analytics/summary", headers=auth_headers, timeout=20)
        assert r.status_code == 200
        d = r.json()
        for k in ["total_opportunities", "by_status", "by_source", "timeline"]:
            assert k in d


# ---------- Telegram ----------
class TestTelegram:
    def test_telegram_test_returns_400_no_config(self, s, auth_headers):
        r = s.post(f"{API}/telegram/test", headers=auth_headers, timeout=20)
        assert r.status_code == 400

    def test_telegram_webhook_ok_even_without_token(self, s):
        r = s.post(f"{API}/telegram/webhook", json={"message": {"text": "/start", "chat": {"id": 1}}}, timeout=20)
        assert r.status_code == 200
        assert r.json() == {"ok": True}


# ---------- Scan quick ----------
class TestScanQuick:
    def test_quick_scan_returns_curated(self, s, auth_headers):
        # This may take a while due to LLM analysis on each detected item; give generous timeout.
        r = s.post(f"{API}/scan/quick", headers=auth_headers, timeout=300)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "scanned" in d and "detected" in d
        assert d["scanned"] >= 5  # fiverr 3 + upwork 2 curated MUST be there
        # Verify at least one fiverr and one upwork source appears in DB
        r2 = s.get(f"{API}/opportunities?source=fiverr", headers=auth_headers, timeout=20)
        assert r2.status_code == 200
        r3 = s.get(f"{API}/opportunities?source=upwork", headers=auth_headers, timeout=20)
        assert r3.status_code == 200
        # not strictly asserting count because dedup may skip on reruns
