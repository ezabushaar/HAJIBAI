import asyncio
from dataclasses import replace
from datetime import date, datetime, timezone

import pytest

from hajib_agent.tools import KNOWLEDGE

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


class TestOpeningHours:
    """What a caller hears when they ask "are you open?". Demo Org A: office, Monday to Friday, 9 to 5."""

    def test_open_now_with_todays_hours(self, repo):
        out = box(repo, now=OPEN).get_opening_hours()
        assert out.ok and out.data["today"] == "Wednesday 2026-12-09" and out.data["local_time"] == "10:00"
        office = out.data["schedules"][0]
        assert office["schedule"] == "office" and office["open_now"] is True
        assert office["today"] == {"hours": ["09:00 to 17:00"], "closed_all_day": False, "note": ""}

    def test_closed_in_the_evening_but_still_reports_the_days_hours(self, repo):
        office = box(repo, now=CLOSED).get_opening_hours().data["schedules"][0]
        assert office["open_now"] is False and office["today"]["hours"] == ["09:00 to 17:00"]

    def test_regular_week_lists_closed_days_as_closed(self, repo):
        week = box(repo).get_opening_hours().data["schedules"][0]["regular_week"]
        assert week["Monday"] == ["09:00 to 17:00"] and week["Saturday"] == "closed" and week["Sunday"] == "closed"

    def test_closure_today_overrides_the_weekly_hours(self, repo):
        repo.org("org-a").exceptions.append(ScheduleException("office", date(2026, 12, 9), True, note="Staff training"))
        office = box(repo, now=OPEN).get_opening_hours().data["schedules"][0]
        assert office["open_now"] is False
        assert office["today"] == {"hours": [], "closed_all_day": True, "note": "Staff training"}

    def test_special_hours_today_replace_the_weekly_hours(self, repo):
        from datetime import time

        repo.org("org-a").exceptions.append(ScheduleException("office", date(2026, 12, 9), False, time(12), time(14)))
        office = box(repo, now=OPEN).get_opening_hours().data["schedules"][0]
        assert office["open_now"] is False  # 10:00 local, special hours start at noon
        assert office["today"]["hours"] == ["12:00 to 14:00"]

    def test_a_closure_with_no_label_covers_every_schedule(self, repo):
        repo.org("org-a").exceptions.append(ScheduleException("", date(2026, 12, 9), True, note="Holiday"))
        assert evaluate_hours("office", repo.hours("org-a"), repo.exceptions("org-a"), OPEN, "America/Indiana/Indianapolis").is_open is False
        assert box(repo, now=OPEN).get_opening_hours().data["schedules"][0]["today"]["closed_all_day"] is True

    def test_a_closure_that_names_the_schedule_beats_a_general_one(self, repo):
        from datetime import time

        repo.org("org-a").exceptions += [
            ScheduleException("", date(2026, 12, 9), True, note="Holiday"),
            ScheduleException("office", date(2026, 12, 9), False, time(9), time(12), note="Short day"),
        ]
        office = box(repo, now=OPEN).get_opening_hours().data["schedules"][0]
        assert office["open_now"] is True and office["today"]["note"] == "Short day"

    def test_upcoming_closures_are_listed_and_old_ones_are_not(self, repo):
        repo.org("org-a").exceptions += [
            ScheduleException("office", date(2026, 12, 1), True, note="Past"),
            ScheduleException("office", date(2026, 12, 25), True, note="Later"),  # past the two-week window
            ScheduleException("office", date(2026, 12, 11), True, note="Inventory day"),
        ]
        changes = box(repo, now=OPEN).get_opening_hours().data["schedules"][0]["dated_changes_next_two_weeks"]
        assert changes == [{"date": "2026-12-11", "weekday": "Friday", "hours": [], "closed_all_day": True, "note": "Inventory day"}]

    def test_naming_a_schedule_narrows_the_answer(self, repo):
        from datetime import time
        from hajib_agent.models import HoursWindow

        repo.org("org-a").hours.append(HoursWindow("kitchen", 2, time(11), time(22)))
        both = box(repo).get_opening_hours().data["schedules"]
        assert [s["schedule"] for s in both] == ["kitchen", "office"]
        only = box(repo).get_opening_hours("the Kitchen").data["schedules"]
        assert [s["schedule"] for s in only] == ["kitchen"]
        assert len(box(repo).get_opening_hours("parking").data["schedules"]) == 2  # unknown name: return everything

    def test_no_hours_listed_means_not_sure_never_a_guess(self, repo):
        repo.org("org-a").hours.clear()
        out = box(repo).get_opening_hours()
        assert out.ok is False and out.data == {"reason": "no_hours_listed"} and out.offer_human is True

    def test_never_reports_another_tenants_hours_or_closures(self, repo):
        repo.org("org-b").exceptions.append(ScheduleException("office", date(2026, 12, 9), True, note="B only"))
        office_a = box(repo, DEMO_A_NUMBER, now=OPEN).get_opening_hours().data["schedules"][0]
        assert office_a["open_now"] is True and office_a["today"]["note"] == ""
        office_b = box(repo, DEMO_B_NUMBER, now=OPEN).get_opening_hours().data["schedules"][0]
        assert office_b["today"]["note"] == "B only"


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
        KNOWLEDGE.clear()  # the next read, as after KnowledgeCache.FRESH_SECONDS
        assert not box(repo).search_knowledge("program Saturday").ok


class TestSearchAndLearning:
    """search_knowledge is the one lookup the voice model has. Demo Org A knows about its Alpha program."""

    def _note(self, repo, org, text, approved=True, category="note", title="Notes"):
        from hajib_agent.models import KnowledgeItem

        repo.org(org).knowledge.append(KnowledgeItem(f"{org}-{len(repo.org(org).knowledge)}", category, title, text, approved, "https://a.example/page", OPEN))

    def test_answers_from_approved_knowledge_and_says_where_it_came_from(self, repo):
        self._note(repo, "org-a", "Free parking is behind the building.", category="page", title="Home: Parking")
        out = box(repo).search_knowledge("parking", "Where can I park?")
        assert out.ok
        first = out.data["snippets"][0]
        assert first == {
            "about": "Home: Parking",
            "text": "Free parking is behind the building.",
            "from": "the organization's website",
            "source": "https://a.example/page",
            "updated": "2026-12-09",
        }
        assert repo.gaps("org-a") == []

    def test_never_uses_text_that_is_waiting_for_approval(self, repo):
        self._note(repo, "org-a", "Free parking is behind the building.", approved=False)
        out = box(repo).search_knowledge("parking", "Where can I park?")
        assert out.ok is False and out.data == {"reason": "not_found"} and out.offer_human is True

    def test_never_uses_another_tenants_knowledge(self, repo):
        self._note(repo, "org-b", "Free parking is behind the building.")
        assert box(repo, DEMO_A_NUMBER).search_knowledge("parking").ok is False
        assert box(repo, DEMO_B_NUMBER).search_knowledge("parking").ok is True

    def test_a_question_with_no_answer_is_remembered_for_the_owner(self, repo):
        b = box(repo)
        out = b.search_knowledge("gift cards", "Do you sell gift cards?")
        assert out.ok is False
        assert repo.gaps("org-a") == []  # not yet: a retry in the other language may still find it
        b.flush_gaps()
        assert repo.gaps("org-a") == ["Do you sell gift cards?"]
        assert repo.gaps("org-b") == []

    def test_without_a_sentence_the_keywords_are_remembered(self, repo):
        b = box(repo)
        b.search_knowledge("gift   cards")
        b.flush_gaps()
        assert repo.gaps("org-a") == ["gift cards"]

    def test_the_same_question_is_remembered_once_per_call(self, repo):
        b = box(repo)
        b.search_knowledge("gift cards", "Do you sell gift cards?")
        b.search_knowledge("giftcard", "do you sell gift cards?")
        b.report_unanswered("Do you sell gift cards?")
        assert repo.gaps("org-a") == ["Do you sell gift cards?"]

    def test_the_model_can_report_a_question_the_results_did_not_answer(self, repo):
        out = box(repo).report_unanswered("  Is the Alpha program   free? ")
        assert out.ok and out.data["noted"] is True
        assert repo.gaps("org-a") == ["Is the Alpha program free?"]

    def test_very_long_or_empty_reports_are_tamed(self, repo):
        b = box(repo)
        b.report_unanswered("")
        b.report_unanswered("x")
        b.report_unanswered("why " * 200)
        assert len(repo.gaps("org-a")) == 1 and len(repo.gaps("org-a")[0]) <= 200

    def test_a_failure_to_remember_never_reaches_the_caller(self, repo):
        def broken(*_args):
            raise RuntimeError("database is down")

        repo.record_gap = broken
        out = box(repo).search_knowledge("gift cards", "Do you sell gift cards?")
        assert out.ok is False and out.data == {"reason": "not_found"}
        assert box(repo).report_unanswered("Do you sell gift cards?").ok

    def test_knowledge_is_read_once_per_call(self, repo):
        calls = []
        original = repo.knowledge

        def counting(org):
            calls.append(org)
            return original(org)

        repo.knowledge = counting
        b = box(repo)
        b.search_knowledge("alpha program")
        b.search_knowledge("saturday")
        b.search_knowledge("gift cards")
        assert calls == ["org-a"]

    def test_an_answer_that_has_expired_is_not_used(self, repo):
        out = box(repo, now=datetime(2027, 2, 1, 15, 0, tzinfo=timezone.utc)).search_knowledge("friday prayer", "When is Friday prayer?")
        assert out.ok is False

    def test_long_text_is_shortened_for_the_call(self, repo):
        self._note(repo, "org-a", "Parking is behind the building. " * 80)
        text = box(repo).search_knowledge("parking").data["snippets"][0]["text"]
        assert len(text) <= 700 and text.endswith(".")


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
        assert asyncio.run(b.transfer_to_contact("org-a-c1")).data["reason"] == "not_allowed"

    def test_cannot_dial_an_arbitrary_number_or_another_orgs_contact(self, repo):
        b = box(repo)
        b.resolve_transfer("general")
        assert not asyncio.run(b.transfer_to_contact("+15551234567")).ok
        assert not asyncio.run(b.transfer_to_contact("org-b-c1")).ok

    def test_no_carrier_reports_the_truth(self, repo):
        b = box(repo, dialer=NoCarrierDialer())
        b.resolve_transfer("general")
        r = asyncio.run(b.transfer_to_contact("org-a-c1"))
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
