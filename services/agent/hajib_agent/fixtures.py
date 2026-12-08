"""DEMO AND TEST FIXTURES ONLY. Nothing here is real customer data and nothing is approved.

IMCA values are the owner's reported draft settings. They are saved unpublished and unapproved, so
the agent cannot use them until the owner approves them. IMCA's production number is not routed.
"""
from __future__ import annotations

from datetime import date, datetime, time, timezone

from .models import Contact, HoursWindow, KnowledgeItem, ReceptionistConfig, RoutingRule
from .repository import InMemoryRepository

DEMO_A_NUMBER = "+15550100001"  # fictional number range
DEMO_B_NUMBER = "+15550100002"
IMCA_TZ = "America/Indiana/Indianapolis"
_UPDATED = datetime(2026, 12, 1, tzinfo=timezone.utc)


def _weekly(label: str, days: range, opens: time, closes: time) -> list[HoursWindow]:
    return [HoursWindow(label, d, opens, closes) for d in days]


def seed_imca_draft(repo: InMemoryRepository, org_id: str = "org-imca") -> str:
    org = repo.org(org_id)
    org.configs.append(
        ReceptionistConfig(
            organization_id=org_id,
            organization_name="IMCA Masjid Al-Fajr",
            timezone=IMCA_TZ,
            greeting="Thank you for calling IMCA Masjid Al-Fajr. I'm the AI receptionist. How can I help you today?",
            languages=("en", "ar"),
            version=1,
            published=False,  # DRAFT: owner approval required
        )
    )
    org.hours += _weekly("office", range(0, 5), time(9), time(17)) + _weekly("masjid", range(0, 7), time(6), time(20))
    org.knowledge.append(
        KnowledgeItem(
            id="imca-address",
            category="faq",
            question="Where is the masjid located?",
            content="2846 Cold Spring Rd, Indianapolis, IN 46222.",
            approved=False,
            source="owner draft, unverified",
            updated_at=_UPDATED,
        )
    )
    return org_id


def seed_demo_org(repo: InMemoryRepository, org_id: str, name: str, number: str, tag: str) -> str:
    """A published demo organization used to prove tenant isolation."""
    org = repo.org(org_id)
    org.configs.append(
        ReceptionistConfig(org_id, name, "America/Indiana/Indianapolis", f"Thank you for calling {name}.", ("en", "ar"), 1, True)
    )
    org.hours += _weekly("office", range(0, 5), time(9), time(17))
    org.knowledge += [
        KnowledgeItem(f"{org_id}-faq", "faq", f"What is the {tag} program?", f"The {tag} program runs every Saturday.", True, "demo fixture", _UPDATED),
        KnowledgeItem(
            f"{org_id}-jumuah",
            "schedule",
            "Friday prayer time",
            f"{tag} Friday prayer is at 1:30 PM.",
            True,
            "demo fixture",
            _UPDATED,
            valid_from=date(2026, 12, 1),
            valid_to=date(2026, 12, 31),
            event_type="jumuah",
        ),
    ]
    org.contacts += [
        Contact(f"{org_id}-c1", "Front desk", "+15550100991", True, True),
        Contact(f"{org_id}-c2", "Unapproved volunteer", "+15550100992", True, False),
    ]
    org.rules.append(RoutingRule("general", 1, (f"{org_id}-c1", f"{org_id}-c2"), "office"))
    repo.add_route(number, org_id)
    return org_id


def demo_repository() -> InMemoryRepository:
    repo = InMemoryRepository()
    seed_demo_org(repo, "org-a", "Demo Org A", DEMO_A_NUMBER, "Alpha")
    seed_demo_org(repo, "org-b", "Demo Org B", DEMO_B_NUMBER, "Beta")
    seed_imca_draft(repo)
    return repo
