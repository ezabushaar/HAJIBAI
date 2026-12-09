"""Small call add-ons kept apart from the LiveKit adapter: lead tags, the after-call webhook.

The webhook address is written by the owner, so it is checked before anything is sent: https only,
standard port, and every address the name resolves to must be public. Sending never raises.
"""
from __future__ import annotations

import ipaddress
import json
import logging
import socket
import urllib.parse
import urllib.request

logger = logging.getLogger("hajib.hooks")

TAGS = ("new_lead", "existing_customer", "urgent", "complaint", "order", "spam", "wrong_number")
WEBHOOK_TIMEOUT = 5.0


def clean_tags(tags) -> list[str]:
    """Known tags only, in a fixed order, no repeats."""
    wanted = {str(t).strip().lower() for t in (tags or [])}
    return [t for t in TAGS if t in wanted]


def safe_webhook(url: str, resolve=socket.getaddrinfo) -> bool:
    """True when the address is https on the standard port and only resolves to public addresses."""
    try:
        parts = urllib.parse.urlsplit((url or "").strip())
    except ValueError:
        return False
    if parts.scheme != "https" or not parts.hostname or parts.username or parts.password:
        return False
    if parts.port not in (None, 443):
        return False
    try:
        infos = resolve(parts.hostname, 443, proto=socket.IPPROTO_TCP)
    except OSError:
        return False
    if not infos:
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global:
            return False
    return True


def call_payload(*, call_id: str, organization_name: str, caller: str | None, started_at: str, seconds: int,
                 summary: str | None, tags: list[str], ended_reason: str) -> dict:
    return {
        "event": "call.ended",
        "call_id": call_id,
        "organization": organization_name,
        "caller": caller or "",
        "started_at": started_at,
        "duration_seconds": seconds,
        "summary": summary or "",
        "tags": tags,
        "ended_reason": ended_reason,
    }


def send_webhook(url: str, payload: dict, opener=urllib.request.urlopen, resolve=socket.getaddrinfo) -> bool:
    """POST the payload as JSON. Redirects are not followed. Returns True on a 2xx answer."""
    if not safe_webhook(url, resolve):
        logger.warning("webhook address refused")
        return False

    class _NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args, **kwargs):  # noqa: ANN002, ANN003
            return None

    req = urllib.request.Request(
        url.strip(),
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "User-Agent": "HAJIB.AI webhook"},
        method="POST",
    )
    try:
        if opener is urllib.request.urlopen:
            resp = urllib.request.build_opener(_NoRedirect).open(req, timeout=WEBHOOK_TIMEOUT)
        else:
            resp = opener(req, timeout=WEBHOOK_TIMEOUT)
        return 200 <= getattr(resp, "status", 0) < 300
    except Exception:
        logger.warning("webhook delivery failed")
        return False


def notify_site(call_id: str, site_url: str | None = None, timeout: float = 5.0) -> bool:
    """Ask the website to email the owner about a finished call. Only the call id is sent: the site
    looks the call up itself and emails once. Never raises."""
    import os
    import urllib.request

    base = (site_url or os.environ.get("HAJIB_SITE_URL") or "https://hajib.ai").rstrip("/")
    if not call_id or not base.startswith("https://"):
        return False
    try:
        req = urllib.request.Request(
            f"{base}/api/calls/notify",
            data=json.dumps({"call_id": call_id}).encode(),
            headers={"Content-Type": "application/json", "User-Agent": "hajib-agent"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310 - fixed https address
            return 200 <= resp.status < 300
    except Exception:
        logger.exception("could not ask the site to email about the call")
        return False
