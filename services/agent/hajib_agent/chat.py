"""Website chat: the same receptionist, typing instead of talking.

A visitor on a business's own website opens the chat bubble (the website's /chat/<key> page). The
website checks the business turned chat on, then creates a LiveKit room and a dispatch whose
metadata says {"mode": "chat", "org_id": ...}. Only the website, with the platform's LiveKit key,
can create that dispatch. The agent answers by text with the same knowledge and tools: answers,
messages, bookings. Nothing is dialed, and no text is sent: booking confirmations go only to
the number a phone call came from, and a chat has none.
"""

from __future__ import annotations

import json
import re

CHAT_MAX_TURNS = 30  # visitor messages per chat
CHAT_MAX_SECONDS = 20 * 60  # a chat closes after 20 minutes

_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")

CHAT_RULES = (
    "\n\nThis conversation is a text chat on the business's website, not a phone call. Write short, "
    "friendly messages of one to three sentences. Do not mention calling, holding or transferring. "
    "You cannot connect the visitor to a person: offer to take a message instead. When you take a "
    "message, ask for their name and a phone number or email."
)


def chat_job(job_metadata: str | None) -> str | None:
    """The organization for a website chat, or None for anything else."""
    if not job_metadata:
        return None
    try:
        data = json.loads(job_metadata)
    except (ValueError, TypeError):
        return None
    if not isinstance(data, dict) or data.get("mode") != "chat":
        return None
    org = str(data.get("org_id") or "").lower()
    return org if _UUID.match(org) else None


def chat_greeting(business: str, language: str = "en") -> str:
    if language == "ar":
        return f"أهلًا بك في {business}. كيف أستطيع مساعدتك؟"
    return f"Hi, welcome to {business}. How can I help you today?"
