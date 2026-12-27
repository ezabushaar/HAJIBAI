"""Appointment booking through the website.

The calendar tokens live only on the website, so the agent asks it for free times and to book.
Each request is signed with a key derived from the Supabase service key (HKDF-SHA256, the same
derivation as the website's lib/server/calendar.ts), so no new secret is needed and the key is
never sent. Never raises: a calendar problem becomes {"ok": False, ...} and the caller is offered
a message instead.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import time
import urllib.request

logger = logging.getLogger("hajib.booking")


def _hkdf(ikm: bytes, salt: bytes, info: bytes, length: int = 32) -> bytes:
    prk = hmac.new(salt, ikm, hashlib.sha256).digest()
    out, block, i = b"", b"", 1
    while len(out) < length:
        block = hmac.new(prk, block + info + bytes([i]), hashlib.sha256).digest()
        out += block
        i += 1
    return out[:length]


def sign(body: str, ts: str, service_key: str) -> str:
    key = _hkdf(service_key.encode(), b"hajib", b"agent-api")
    return hmac.new(key, f"{ts}.{body}".encode(), hashlib.sha256).hexdigest()


def call_site(payload: dict, environ=os.environ, timeout: float = 12.0, opener=urllib.request.urlopen) -> dict:
    base = (environ.get("HAJIB_SITE_URL") or "https://hajib.ai").rstrip("/")
    # HAJIB_AGENT_SIGNING_SECRET, when set on both the agent and the website, replaces the service key.
    key = environ.get("HAJIB_AGENT_SIGNING_SECRET") or environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
    if not key or not base.startswith("https://"):
        return {"ok": False, "reason": "not_configured"}
    body = json.dumps(payload, separators=(",", ":"))
    ts = str(int(time.time()))
    req = urllib.request.Request(
        f"{base}/api/agent/booking",
        data=body.encode(),
        headers={
            "Content-Type": "application/json",
            "User-Agent": "hajib-agent",
            "x-hajib-ts": ts,
            "x-hajib-sign": sign(body, ts, key),
        },
        method="POST",
    )
    try:
        with opener(req, timeout=timeout) as res:
            data = json.loads(res.read().decode() or "{}")
            return data if isinstance(data, dict) else {"ok": False, "reason": "bad_answer"}
    except Exception as e:  # noqa: BLE001 - booking must never end a call
        if getattr(e, "code", None) == 401:
            logger.error("the website refused the agent's signature: check that both use the same secret key")
        else:
            logger.warning("booking request failed: %s", e)
        return {"ok": False, "reason": "calendar_unreachable"}


def find_times(org: str, service: str, day: str, **kw) -> dict:
    return call_site({"action": "slots", "org": org, "service": service, "day": day}, **kw)


def book(org: str, service: str, start: str, name: str, phone: str, notes: str, call_id: str | None, caller: str | None = None, **kw) -> dict:
    """caller is the number the call came from (from the phone network). Only then may the website
    text a confirmation, and only to that number. Website chats pass None."""
    payload = {"action": "book", "org": org, "service": service, "start": start, "name": name, "phone": phone, "notes": notes, "call_id": call_id}
    if caller:
        payload.update({"confirm_text": True, "caller": caller})
    return call_site(payload, **kw)


def text_caller(org: str, to: str, kind: str, link: str, call_id: str | None, **kw) -> dict:
    return call_site({"action": "text", "org": org, "to": to, "kind": kind, "link": link, "call_id": call_id}, **kw)
