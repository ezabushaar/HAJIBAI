"""Outbound transfer adapter.

Day 1 has no carrier. NoCarrierDialer reports the real outcome: nothing was dialed. The agent must
never tell a caller that someone was reached unless a dialer returns "connected".
"""
from __future__ import annotations

from typing import Protocol

OUTCOMES = {"connected", "busy", "no_answer", "rejected", "failed", "not_attempted"}


class Dialer(Protocol):
    def dial(self, organization_id: str, phone_e164: str) -> str: ...


class NoCarrierDialer:
    def dial(self, organization_id: str, phone_e164: str) -> str:
        return "not_attempted"
