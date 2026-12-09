"""Transfer rules by reason and time of day, what happens when no one answers, and warm transfer."""
from __future__ import annotations

from datetime import datetime, time, timezone

import pytest

from hajib_agent.dialer import warm_transfer_enabled, whisper_text
from hajib_agent.fixtures import DEMO_A_NUMBER, demo_repository
from hajib_agent.models import Contact, HoursWindow, RoutingRule
from hajib_agent.tenant import resolve_tenant
from hajib_agent.tools import ToolBox

DAY = datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc)  # 10 am Wednesday in Indianapolis
EVENING = datetime(2026, 12, 9, 23, 30, tzinfo=timezone.utc)  # 6:30 pm


class Recorder:
    def __init__(self, outcome="no_answer"):
        self.outcome = outcome
        self.calls = []

    def dial(self, organization_id, phone_e164, whisper=None):
        self.calls.append((organization_id, phone_e164, whisper))
        return self.outcome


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


def box(repo, now=DAY, dialer=None):
    return ToolBox(repo, resolve_tenant(repo, DEMO_A_NUMBER), dialer=dialer, clock=lambda: now)


def test_reason_and_time_of_day_pick_the_person(repo):
    assert box(repo).resolve_transfer("sales").data["contacts"] == [{"id": "org-a-sales", "label": "Sales"}]
    assert box(repo, EVENING).resolve_transfer("sales").data["contacts"] == [{"id": "org-a-oncall", "label": "On call"}]


def test_intents_are_listed_for_the_receptionist(repo):
    assert box(repo).transfer_intents() == ["general", "sales"]


def test_voicemail_fallback_when_not_answered(repo):
    b = box(repo, dialer=Recorder("no_answer"))
    b.resolve_transfer("sales")
    result = b.transfer_to_contact("org-a-sales")
    assert not result.ok and result.data["outcome"] == "no_answer"
    assert "leave a message in their own words" in result.data["next"]


def test_no_fallback_rule_suggests_calling_back(repo):
    b = box(repo, EVENING, dialer=Recorder("busy"))
    b.resolve_transfer("sales")
    assert "calling back" in b.transfer_to_contact("org-a-oncall").data["next"]


def test_take_message_is_the_default(repo):
    b = box(repo, dialer=Recorder("failed"))
    b.resolve_transfer("general")
    assert "offer to take a message" in b.transfer_to_contact("org-a-c1").data["next"]


def test_connected_has_no_next_step(repo):
    b = box(repo, dialer=Recorder("connected"))
    b.resolve_transfer("sales")
    result = b.transfer_to_contact("org-a-sales")
    assert result.ok and "next" not in result.data


class TestWarmTransfer:
    def test_off_unless_turned_on(self):
        assert not warm_transfer_enabled({})
        assert not warm_transfer_enabled({"HAJIB_WARM_TRANSFER": "true"})
        assert warm_transfer_enabled({"HAJIB_WARM_TRANSFER": "1"})

    def test_whisper_says_who_and_why_without_the_number(self):
        assert whisper_text("Test  Caller", "a wholesale order") == "Hajib here with a call from Test Caller about a wholesale order. Connecting you now."
        assert whisper_text("", "") == "Hajib here with a caller. Connecting you now."
        assert "—" not in whisper_text("a", "b")

    def test_off_sends_no_whisper(self, repo):
        dialer = Recorder("connected")
        b = box(repo, dialer=dialer)
        b.resolve_transfer("sales")
        b.transfer_to_contact("org-a-sales", "Test Caller", "an order")
        assert dialer.calls[0][2] is None

    def test_on_sends_the_whisper(self, repo, monkeypatch):
        monkeypatch.setenv("HAJIB_WARM_TRANSFER", "1")
        dialer = Recorder("connected")
        b = box(repo, dialer=dialer)
        b.resolve_transfer("sales")
        b.transfer_to_contact("org-a-sales", "Test Caller", "an order")
        assert dialer.calls[0][2] == "Hajib here with a call from Test Caller about an order. Connecting you now."
