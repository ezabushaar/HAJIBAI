from dataclasses import replace
from datetime import date, datetime, timezone

import pytest

from hajib_agent.dialer import NoCarrierDialer
from hajib_agent.fixtures import DEMO_A_NUMBER, DEMO_B_NUMBER, demo_repository
from hajib_agent.hours import evaluate_hours
from hajib_agent.models import ScheduleException
from hajib_agent.tenant import Fallback, TenantContext, resolve_tenant
from hajib_agent.tools import ToolBox

# Dec 9 2026 is a Wednesday. 15:00 UTC = 10:00 in Indianapolis (UTC-5): inside office hours.
OPEN = datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc)
# 03:00 UTC = 22:00 the previous evening in Indianapolis: closed.
CLOSED = datetime(2026, 12, 10, 3, 0, tzinfo=timezone.utc)


@pytest.fixture
def repo():
    return demo_repository()


def box(repo, number=DEMO_A_NUMBER, now=OPEN, dialer=None):
    ctx = resolve_tenant(repo, number)
    assert isinstance(ctx, TenantContext)
    return ToolBox(repo, ctx, dialer=dialer, clock=lambda: now)


class TestTenantResolution:
    def test_known_number_resolves_to_its_org(self, repo):
        ctx = resolve_tenant(repo, DEMO_A_NUMBER)
        assert isinstance(ctx, TenantContext) and ctx.organization_id == "org-a"

    def test_unknown_number_gets_neutral_fallback(self, repo):
        out = resolve_tenant(repo, "+15559999999")
        assert isinstance(out, Fallback)
        assert "Demo Org" not in out.greeting

    def test_missing_number_gets_fallback(self, repo):
        assert isinstance(resolve_tenant(repo, None), Fallback)

    def test_disabled_route_gets_fallback(self, repo):
        repo.add_route(DEMO_A_NUMBER, "org-a", enabled=False)
        assert isinstance(resolve_tenant(repo, DEMO_A_NUMBER), Fallback)

    def test_unpublished_draft_cannot_answer_calls(self, repo):
        repo.add_route("+15550100003", "org-imca")
        assert isinstance(resolve_tenant(repo, "+15550100003"), Fallback)


class TestHours:
    def test_open_during_weekday_office_hours(self, repo):
        s = evaluate_hours("office", repo.hours("org-a"), [], OPEN, "America/Indiana/Indianapolis")
        assert s.is_open

    def test_closed_in_the_evening_local_time(self, repo):
        s = evaluate_hours("office", repo.hours("org-a"), [], CLOSED, "America/Indiana/Indianapolis")
        assert not s.is_open

    def test_dated_closure_overrides_weekly_hours(self, repo):
        ex = [ScheduleException("office", date(2026, 12, 9), closed=True, note="holiday")]
        s = evaluate_hours("office", repo.hours("org-a"), ex, OPEN, "America/Indiana/Indianapolis")
        assert not s.is_open and s.note == "holiday"


class TestKnowledge:
    def test_returns_approved_schedule_with_source(self, repo):
        r = box(repo).get_schedule(date(2026, 12, 11), "jumuah")
        assert r.ok and "Alpha" in r.data["schedule"] and r.data["source"] == "demo fixture"

    def test_expired_schedule_is_not_guessed(self, repo):
        r = box(repo).get_schedule(date(2027, 3, 1), "jumuah")
        assert not r.ok and r.offer_human

    def test_never_returns_another_tenants_knowledge(self, repo):
        r = box(repo, DEMO_A_NUMBER).search_knowledge("Beta program Saturday")
        assert all("Beta" not in s["text"] for s in r.data.get("snippets", []))

    def test_unapproved_items_are_invisible(self, repo):
        faq = repo.org("org-a").knowledge[0]
        assert box(repo).search_knowledge("program Saturday").ok  # visible while approved
        repo.org("org-a").knowledge[0] = replace(faq, approved=False)
        assert not box(repo).search_knowledge("program Saturday").ok


class TestTransfer:
    def test_resolves_only_approved_contacts_and_hides_numbers(self, repo):
        r = box(repo).resolve_transfer("general")
        assert r.ok
        assert [c["id"] for c in r.data["contacts"]] == ["org-a-c1"]
        assert "phone" not in str(r.data)

    def test_no_one_available_after_hours_means_take_a_message(self, repo):
        r = box(repo, now=CLOSED).resolve_transfer("general")
        assert not r.ok and r.data["next"] == "take_message"

    def test_cannot_dial_a_contact_that_was_not_resolved(self, repo):
        b = box(repo)
        assert b.transfer_to_contact("org-a-c1").data["reason"] == "not_allowed"

    def test_cannot_dial_an_arbitrary_number_or_another_orgs_contact(self, repo):
        b = box(repo)
        b.resolve_transfer("general")
        assert not b.transfer_to_contact("+15551234567").ok
        assert not b.transfer_to_contact("org-b-c1").ok

    def test_no_carrier_reports_the_truth(self, repo):
        b = box(repo, dialer=NoCarrierDialer())
        b.resolve_transfer("general")
        r = b.transfer_to_contact("org-a-c1")
        assert not r.ok and r.data["outcome"] == "not_attempted"
        assert repo.transfer_attempts("org-a")[0].outcome == "not_attempted"
        assert repo.transfer_attempts("org-b") == []


class TestMessages:
    def test_message_is_stored_for_its_own_org_only(self, repo):
        r = box(repo).create_message("Sam", "+13175550123", "Please call me back about the pantry", "normal")
        assert r.ok
        assert len(repo.messages("org-a")) == 1 and repo.messages("org-b") == []

    @pytest.mark.parametrize("callback", ["", "abc", "12"])
    def test_rejects_bad_callback(self, repo, callback):
        assert not box(repo).create_message("Sam", callback, "hello").ok

    def test_rejects_unknown_urgency_and_empty_summary(self, repo):
        b = box(repo)
        assert not b.create_message("Sam", "+13175550123", "hi", "critical").ok
        assert not b.create_message("Sam", "+13175550123", "  ").ok

    def test_second_tenant_isolation_end_to_end(self, repo):
        a, b = box(repo, DEMO_A_NUMBER), box(repo, DEMO_B_NUMBER)
        assert "Alpha" in a.get_schedule(date(2026, 12, 11), "jumuah").data["schedule"]
        assert "Beta" in b.get_schedule(date(2026, 12, 11), "jumuah").data["schedule"]
