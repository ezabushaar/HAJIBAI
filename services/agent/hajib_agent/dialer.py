"""Outbound transfer adapter.

Day 1 has no carrier. NoCarrierDialer reports the real outcome: nothing was dialed. The agent must
never tell a caller that someone was reached unless a dialer returns "connected".
"""
from __future__ import annotations

from typing import Protocol

OUTCOMES = {"connected", "busy", "no_answer", "rejected", "failed", "not_attempted"}


class Dialer(Protocol):
    # whisper, when given, is said to the person who answers before the caller is joined.
    def dial(self, organization_id: str, phone_e164: str, whisper: str | None = None) -> str: ...


class NoCarrierDialer:
    def dial(self, organization_id: str, phone_e164: str, whisper: str | None = None) -> str:
        return "not_attempted"


def warm_transfer_enabled(environ: dict | None = None) -> bool:
    """Warm transfer (a short whisper to staff before the caller is joined). Off unless the owner turns it on."""
    import os

    return (environ if environ is not None else os.environ).get("HAJIB_WARM_TRANSFER") == "1"


def whisper_text(caller_name: str, reason: str) -> str:
    """What staff hear when they pick up a transferred call: who is calling and why, in a few words.

    Only what the caller said on this call. Never their number, which staff can see on their phone.
    """
    name = " ".join((caller_name or "").split())[:60]
    why = " ".join((reason or "").split())[:160]
    who = f"a call from {name}" if name else "a caller"
    return f"Hajib here with {who}{f' about {why}' if why else ''}. Connecting you now."
