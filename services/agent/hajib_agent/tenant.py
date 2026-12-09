"""Resolve which organization a call belongs to.

The tenant comes only from the number the carrier delivered the call to (a trusted, provisioned
mapping). Caller ID and anything the caller says are never used to pick a tenant.
"""
from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass

from .models import ReceptionistConfig
from .repository import TenantRepository

logger = logging.getLogger("hajib.tenant")

# Said when the database cannot be reached. Names no organization, because none could be checked.
OUTAGE_GREETING = (
    "Thank you for calling. I'm sorry, our phone system is having trouble right now. Please try again in a few minutes."
)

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
    """Unknown number, disabled route, or no published config: neutral fallback, no tenant data.

    If the database cannot be reached the caller still hears a short apology instead of silence.
    """
    if not dialed_e164:
        return Fallback()
    try:
        org_id = repo.find_org_for_number(dialed_e164)
        if org_id is None:
            return Fallback()
        config = repo.get_published_config(org_id)
    except Exception:
        logger.exception("could not look up the organization for a call")
        return Fallback(OUTAGE_GREETING)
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


_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


TEST_MODES = ("web_test", "phone_test")


def test_call(job_metadata: str | None) -> tuple[str, str] | None:
    """(organization, mode) for a test call, or None for a real call.

    mode is web_test (the owner talks in the browser) or phone_test (the receptionist calls the
    owner's phone). Only the job's dispatch metadata is read. The website, or the owner's own test
    workflow, creates that dispatch with the platform's LiveKit key, so a caller cannot write it.
    """
    if not job_metadata:
        return None
    try:
        data = json.loads(job_metadata)
    except (ValueError, TypeError):
        return None
    if not isinstance(data, dict) or data.get("mode") not in TEST_MODES:
        return None
    org = str(data.get("org_id") or "").lower()
    return (org, str(data["mode"])) if _UUID.match(org) else None


def web_test_org(job_metadata: str | None) -> str | None:
    """The organization for any test call, or None. Kept for callers that only need the org."""
    found = test_call(job_metadata)
    return found[0] if found else None


def resolve_test_tenant(repo: TenantRepository, organization_id: str) -> TenantContext | Fallback:
    """A dashboard test call hears the receptionist as it is now, approved or still a draft."""
    load = getattr(repo, "get_test_config", None) or repo.get_published_config
    try:
        config = load(organization_id)
    except Exception:
        logger.exception("could not load the receptionist for a test call")
        return Fallback(OUTAGE_GREETING)
    if config is None:
        return Fallback()
    return TenantContext(organization_id=organization_id, config=config)
