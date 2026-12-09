"""Included minutes at the start of a call. Plain Python: nothing here imports LiveKit.

The database works out the minutes used this period and the allowance (migration 0012). Here the
agent reads that once per call and, when the allowance is used up and the organization's setting
is "limited", still answers: it greets as usual, says the line is limited, offers to take a
message and keeps the call short. A caller is never left in silence.

The check fails open. If the database is slow or down, the call is answered normally and a log
line says why: a caller hearing nothing, or a business losing a call because of our own outage,
is worse than a few unbilled minutes. See docs/usage-cap.md.
"""
from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass
from typing import Callable

from .speech import phrase

logger = logging.getLogger("hajib.usage")

# How long the start of a call may wait for the check. Callers hear ringing meanwhile.
USAGE_CHECK_TIMEOUT = 1.5
# The longest a limited call may run: enough to take a message.
LIMITED_MAX_MINUTES = 3

LIMITED_RULES = """
This line is limited right now: the organization has used all of its included minutes for this period.
- Say once, briefly, that the line is limited today and that you can take a message for the team. Do not say why or mention minutes or billing.
- Do not answer long questions or search at length. Offer to take a message instead: the caller's name, a callback number and a short message.
- Confirm the callback with check_callback, save it with create_message, say goodbye and call end_call.
- The emergency rule above still applies in full.
""".strip()


@dataclass(frozen=True)
class UsageCheck:
    state: str = "unknown"  # ok, warning, over, no_cap; unknown when it could not be checked
    at_limit: str = "limited"  # limited or continue; anything else is read as limited
    used_seconds: int = 0
    allowance_minutes: int | None = None

    @property
    def limited(self) -> bool:
        """True only when the allowance is used up and the setting is not "continue"."""
        return self.state == "over" and self.at_limit != "continue"


def parse_usage(rows: object) -> UsageCheck:
    """The first row of usage_check(). Anything missing or strange means answer normally."""
    if not isinstance(rows, list) or not rows or not isinstance(rows[0], dict):
        return UsageCheck()
    r = rows[0]
    state = str(r.get("state") or "unknown")
    if state not in ("ok", "warning", "over", "no_cap"):
        state = "unknown"
    try:
        used = int(r.get("used_seconds") or 0)
    except (TypeError, ValueError):
        used = 0
    allowance = r.get("allowance_minutes")
    return UsageCheck(
        state=state,
        at_limit="continue" if r.get("at_limit") == "continue" else "limited",
        used_seconds=used,
        allowance_minutes=int(allowance) if isinstance(allowance, (int, float)) else None,
    )


async def check_usage(
    fn: Callable[[str], UsageCheck] | None, organization_id: str, timeout: float = USAGE_CHECK_TIMEOUT
) -> UsageCheck:
    """Run the repository's usage check without holding up the call. Fails open, with a log line."""
    if fn is None:
        return UsageCheck()
    try:
        return await asyncio.wait_for(asyncio.to_thread(fn, organization_id), timeout)
    except TimeoutError:
        logger.warning("usage check took longer than %.1f s, answering normally (fail open)", timeout)
    except Exception:
        logger.warning("usage check failed, answering normally (fail open)", exc_info=True)
    return UsageCheck()


def apply_usage(
    usage: UsageCheck, instructions: str, greeting: str, max_call_minutes: int, language: str | None
) -> tuple[str, str, int]:
    """Instructions, greeting and length limit for this call. Unchanged unless the call is limited."""
    if not usage.limited:
        return instructions, greeting, max_call_minutes
    return (
        f"{instructions}\n\n{LIMITED_RULES}",
        f"{greeting} {phrase('limited', language)}",
        min(max_call_minutes, LIMITED_MAX_MINUTES),
    )
