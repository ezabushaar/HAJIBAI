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


_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


def web_test_org(job_metadata: str | None) -> str | None:
    """The organization for a test call from the dashboard, or None.

    Only the job's dispatch metadata is read. The website creates that dispatch with the platform's
    own LiveKit key after checking who is signed in, so a browser cannot write or change it.
    """
    if not job_metadata:
        return None
    try:
        data = json.loads(job_metadata)
    except (ValueError, TypeError):
        return None
    if not isinstance(data, dict) or data.get("mode") != "web_test":
        return None
    org = str(data.get("org_id") or "").lower()
    return org if _UUID.match(org) else None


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
