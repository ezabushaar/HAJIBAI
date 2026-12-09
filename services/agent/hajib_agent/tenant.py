"""Resolve which organization a call belongs to.

The tenant comes only from the number the carrier delivered the call to (a trusted, provisioned
mapping). Caller ID and anything the caller says are never used to pick a tenant.
"""
from __future__ import annotations

import json
from dataclasses import dataclass

from .models import ReceptionistConfig
from .repository import TenantRepository

NEUTRAL_FALLBACK_GREETING = (
    "Thank you for calling. I'm sorry, we can't take your call right now. Please try again later."
)


@dataclass(frozen=True)
class TenantContext:
    organization_id: str
    config: ReceptionistConfig


@dataclass(frozen=True)
class Fallback:
    greeting: str = NEUTRAL_FALLBACK_GREETING


def resolve_tenant(repo: TenantRepository, dialed_e164: str | None) -> TenantContext | Fallback:
    """Unknown number, disabled route, or no published config: neutral fallback, no tenant data."""
    if not dialed_e164:
        return Fallback()
    org_id = repo.find_org_for_number(dialed_e164)
    if org_id is None:
        return Fallback()
    config = repo.get_published_config(org_id)
    if config is None:
        return Fallback()
    return TenantContext(organization_id=org_id, config=config)


def call_test_number(job_metadata: str | None, allowed: str | None) -> str | None:
    """The number a scripted test call stands in for, or None.

    A test call from scripts/call_test.py is not a phone call, so no carrier says which number was
    dialed. It names one in the dispatch metadata instead: {"call_test": true, "dialed_number": ...}.
    Only a number listed in the agent's HAJIB_TEST_NUMBERS setting (comma separated) is used, so a
    test can only reach an organization the owner set aside for testing. Anything else gives None,
    which means the neutral fallback, exactly as before.
    """
    numbers = {n.strip() for n in (allowed or "").split(",") if n.strip()}
    if not numbers or not job_metadata:
        return None
    try:
        data = json.loads(job_metadata)
    except ValueError:
        return None
    if not isinstance(data, dict) or data.get("call_test") is not True:
        return None
    number = data.get("dialed_number")
    return number if isinstance(number, str) and number in numbers else None
