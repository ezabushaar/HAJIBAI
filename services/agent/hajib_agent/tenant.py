"""Resolve which organization a call belongs to.

The tenant comes only from the number the carrier delivered the call to (a trusted, provisioned
mapping). Caller ID and anything the caller says are never used to pick a tenant.
"""
from __future__ import annotations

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
