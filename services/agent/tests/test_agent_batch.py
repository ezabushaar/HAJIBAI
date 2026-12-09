"""The outage greeting, language choice, the closed-now rule, spell-back, vocabulary, and the
repository calls that feed spam marking and reply time."""
from __future__ import annotations

import json
from datetime import datetime, time, timezone
from urllib.parse import parse_qs, urlparse

import pytest

from hajib_agent.calls import closed_now
from hajib_agent.hooks import clean_tags
from hajib_agent.models import HoursWindow, ReceptionistConfig
from hajib_agent.prompt import CLOSED_NOW, build_instructions, language_rule
from hajib_agent.repository import InMemoryRepository
from hajib_agent.speech import phrase, spell_out, vocabulary_terms
from hajib_agent.supabase_repo import SupabaseRepository
from hajib_agent.tenant import NEUTRAL_FALLBACK_GREETING, OUTAGE_GREETING, Fallback, resolve_tenant, resolve_test_tenant

ORG = "aaaaaaaa-0000-0000-0000-000000000001"


def config(**changes) -> ReceptionistConfig:
    base = dict(
        organization_id=ORG, organization_name="Cedar Grill", timezone="America/Indiana/Indianapolis",
        greeting="Thanks for calling Cedar Grill.", languages=("en", "ar"), version=1, published=True,
    )
    base.update(changes)
    return ReceptionistConfig(**base)


class BrokenRepo(InMemoryRepository):
    def find_org_for_number(self, dialed_e164):
        raise ConnectionError("database down")

    def get_published_config(self, organization_id):
        raise ConnectionError("database down")


class TestOutage:
    def test_database_down_gives_the_outage_greeting(self):
        result = resolve_tenant(BrokenRepo(), "+15550100001")
        assert isinstance(result, Fallback)
        assert result.greeting == OUTAGE_GREETING

    def test_test_call_with_database_down(self):
        result = resolve_test_tenant(BrokenRepo(), ORG)
        assert isinstance(result, Fallback) and result.greeting == OUTAGE_GREETING

    def test_unknown_number_keeps_the_neutral_greeting(self):
        result = resolve_tenant(InMemoryRepository(), "+15550100009")
        assert isinstance(result, Fallback) and result.greeting == NEUTRAL_FALLBACK_GREETING

    def test_outage_greeting_names_no_organization(self):
        assert "Cedar" not in OUTAGE_GREETING and "—" not in OUTAGE_GREETING


class TestLanguageChoice:
    def test_both_languages_follow_the_caller(self):
        assert language_rule(("en", "ar")) == ""
        assert "the owner chose" not in build_instructions(config())

    @pytest.mark.parametrize("code,name", [("en", "English"), ("ar", "Arabic")])
    def test_one_language_is_always_used(self, code, name):
        text = build_instructions(config(languages=(code,)))
        assert f"the owner chose {name} only" in text
        assert f"Always answer in {name}" in text

    def test_unknown_codes_are_ignored(self):
        assert language_rule(("fr",)) == ""
        assert language_rule(()) == ""


class TestClosedNow:
    WINDOWS = [HoursWindow("office", d, time(9), time(17)) for d in range(5)]

    def test_closed_on_a_weekday_night(self):
        night = datetime(2026, 12, 9, 4, 0, tzinfo=timezone.utc)  # 11 pm Tuesday in Indianapolis
        assert closed_now(self.WINDOWS, [], night, "America/Indiana/Indianapolis")

    def test_open_during_the_day(self):
        noon = datetime(2026, 12, 9, 17, 0, tzinfo=timezone.utc)  # noon Wednesday
        assert not closed_now(self.WINDOWS, [], noon, "America/Indiana/Indianapolis")

    def test_no_hours_is_not_closed(self):
        assert not closed_now([], [], datetime(2026, 12, 9, 4, 0, tzinfo=timezone.utc), "UTC")

    def test_rule_only_when_closed(self):
        assert CLOSED_NOW in build_instructions(config(), closed_now=True)
        assert CLOSED_NOW not in build_instructions(config())


class TestSpellOut:
    def test_email(self):
        assert spell_out("Sami@x.co") == "S, A, M, I, at, X, dot, C, O"

    def test_digits_are_words(self):
        assert spell_out("ab12") == "A, B, one, two"

    def test_spaces_pause(self):
        assert spell_out("Al Amin") == "A, L ... A, M, I, N"

    def test_arabic(self):
        assert spell_out("a.b", "ar") == "A، نقطة، B"

    def test_empty(self):
        assert spell_out("") == ""


class TestVocabulary:
    def test_name_then_contacts_then_owner_words(self):
        terms = vocabulary_terms("Cedar Grill", ["Imam Ahmad", "Sales desk"], "Shawarma Deluxe, Kunafa\nZaatar")
        assert terms == ["Cedar Grill", "Imam Ahmad", "Sales desk", "Shawarma Deluxe", "Kunafa", "Zaatar"]

    def test_duplicates_and_blanks_dropped_and_capped(self):
        terms = vocabulary_terms("A", ["a", ""], ",".join(f"w{i}" for i in range(40)))
        assert terms[0] == "A" and len(terms) == 20


class TestPhrases:
    def test_loop_line_in_both_languages(self):
        assert phrase("loop", "en").startswith("I'm sorry")
        assert phrase("loop", "ar") != phrase("loop", "en")
        assert "—" not in phrase("loop", "en")


class TestTags:
    def test_complaint_is_kept(self):
        assert clean_tags(["complaint", "urgent", "made_up"]) == ["urgent", "complaint"]


class Fake:
    def __init__(self, rows=None):
        self.requests = []
        self.rows = rows or []

    def __call__(self, method, url, headers, body):
        self.requests.append((method, url, body))
        return self.rows if method == "GET" else None


class TestRepository:
    def test_recent_calls(self):
        api = Fake([
            {"started_at": "2026-12-09T10:00:00+00:00", "duration_seconds": 4},
            {"started_at": "2026-12-09T09:00:00Z", "duration_seconds": None},
            {"started_at": "not a time", "duration_seconds": 3},
        ])
        repo = SupabaseRepository("https://example.supabase.co", "key", api)
        rows = repo.recent_calls(ORG, "+13175550123")
        assert rows == [
            (datetime(2026, 12, 9, 10, tzinfo=timezone.utc), 4),
            (datetime(2026, 12, 9, 9, tzinfo=timezone.utc), None),
        ]
        query = parse_qs(urlparse(api.requests[0][1]).query)
        assert query["organization_id"] == [f"eq.{ORG}"]
        assert query["caller_e164"] == ["eq.+13175550123"]

    def test_recent_calls_needs_an_organization(self):
        with pytest.raises(ValueError):
            SupabaseRepository("https://example.supabase.co", "key", Fake()).recent_calls("", "+13175550123")

    def test_recent_calls_without_caller(self):
        api = Fake()
        assert SupabaseRepository("https://example.supabase.co", "key", api).recent_calls(ORG, None) == []
        assert api.requests == []

    def test_reply_time_is_saved_and_clamped(self):
        api = Fake()
        repo = SupabaseRepository("https://example.supabase.co", "key", api)
        repo.save_call_details(ORG, "call-1", None, None, "completed", ["complaint"], 900)
        repo.save_call_details(ORG, "call-1", None, None, "completed", None, 10_000_000)
        first, second = (json.loads(r[2]) for r in api.requests)
        assert first == {"ended_reason": "completed", "tags": ["complaint"], "reply_ms": 900}
        assert second["reply_ms"] == 600000

    def test_vocabulary_is_read(self):
        row = {"display_name": "X", "timezone": "UTC", "greeting": "Hi", "languages": ["en"], "version": 1, "vocabulary": "Kunafa"}
        repo = SupabaseRepository("https://example.supabase.co", "key", Fake())
        assert repo._config(ORG, row).vocabulary == "Kunafa"
