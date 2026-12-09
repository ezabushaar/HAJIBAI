"""Transfer rules by reason and time of day."""
from __future__ import annotations

from datetime import datetime, time, timezone

import pytest

from hajib_agent.fixtures import DEMO_A_NUMBER, demo_repository
from hajib_agent.models import Contact, HoursWindow, RoutingRule
from hajib_agent.tenant import resolve_tenant
from hajib_agent.tools import ToolBox

DAY = datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc)  # 10 am Wednesday in Indianapolis
EVENING = datetime(2026, 12, 9, 23, 30, tzinfo=timezone.utc)  # 6:30 pm


@pytest.fixture
def repo():
    repo = demo_repository()
    org = repo.org("org-a")
    org.contacts += [Contact("org-a-sales", "Sales", "+15550100993", True, True), Contact("org-a-oncall", "On call", "+15550100994", True, True)]
    org.hours += [HoursWindow("evening", 2, time(17), time(22))]
    org.rules += [
        RoutingRule("sales", 1, ("org-a-sales",), "office", "voicemail"),
        RoutingRule("sales", 2, ("org-a-oncall",), "evening", "none"),
    ]
    return repo


def box(repo, now=DAY):
    return ToolBox(repo, resolve_tenant(repo, DEMO_A_NUMBER), clock=lambda: now)


def test_reason_and_time_of_day_pick_the_person(repo):
    assert box(repo).resolve_transfer("sales").data["contacts"] == [{"id": "org-a-sales", "label": "Sales"}]
    assert box(repo, EVENING).resolve_transfer("sales").data["contacts"] == [{"id": "org-a-oncall", "label": "On call"}]


def test_intents_are_listed_for_the_receptionist(repo):
    assert box(repo).transfer_intents() == ["general", "sales"]
