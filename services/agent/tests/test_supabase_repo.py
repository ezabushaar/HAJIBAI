"""SupabaseRepository against a fake PostgREST transport. No network, no secrets."""
from __future__ import annotations

import json
from urllib.parse import parse_qs, urlparse

import pytest

from hajib_agent.models import Message, TransferAttempt
from hajib_agent.supabase_repo import SupabaseRepository

ORG_A = "aaaaaaaa-0000-0000-0000-000000000001"
ORG_B = "bbbbbbbb-0000-0000-0000-000000000002"


class FakePostgrest:
    def __init__(self) -> None:
        self.requests: list[tuple[str, str, dict, bytes | None]] = []
        self.tables: dict[str, list[dict]] = {}

    def __call__(self, method, url, headers, body):
        self.requests.append((method, url, headers, body))
        parsed = urlparse(url)
        table = parsed.path.rsplit("/", 1)[-1]
        if method == "PATCH":
            return None
        if method == "POST":
            row = {"id": "11111111-0000-0000-0000-000000000001", **json.loads(body)}
            self.tables.setdefault(table, []).append(row)
            return [row]
        query = parse_qs(parsed.query)
        rows = self.tables.get(table, [])
        for key, val in query.items():
            if key == "select":
                continue
            rows = [r for r in rows if f"eq.{r.get(key)}" == val[0]] if val[0].startswith("eq.") else rows
        return rows


@pytest.fixture
def api():
    return FakePostgrest()


@pytest.fixture
def repo(api):
    return SupabaseRepository("https://example.supabase.co", "service-key-for-test", api)


def test_rejects_non_https_url():
    with pytest.raises(ValueError):
        SupabaseRepository("http://example.com", "k")


def test_every_scoped_read_filters_by_organization(repo, api):
    for fn in (repo.hours, repo.exceptions, repo.knowledge, repo.contacts, repo.rules, repo.messages,
               repo.transfer_attempts, repo.get_published_config):
        api.requests.clear()
        fn(ORG_A)
        assert api.requests, fn
        for _, url, _, _ in api.requests:
            assert f"organization_id=eq.{ORG_A}" in url, (fn.__name__, url)


def test_empty_organization_id_is_refused(repo):
    with pytest.raises(ValueError):
        repo.knowledge("")
    with pytest.raises(ValueError):
        repo.save_message(Message("", "", "n", "+15550100001", "s", "normal"))


def test_org_a_never_reads_org_b_rows(repo, api):
    api.tables["contacts"] = [
        {"id": "c1", "organization_id": ORG_A, "display_name": "A person", "phone_e164": "+15550100001", "active": True, "approved": True},
        {"id": "c2", "organization_id": ORG_B, "display_name": "B person", "phone_e164": "+15550100002", "active": True, "approved": True},
    ]
    got = repo.contacts(ORG_A)
    assert [c.label for c in got] == ["A person"]


def test_find_org_for_number_needs_an_active_org(repo, api):
    api.tables["phone_numbers"] = [{"e164": "+15550100001", "organization_id": ORG_A}]
    api.tables["organizations"] = [{"id": ORG_A, "status": "disabled"}]
    api.tables["billing_accounts"] = [{"organization_id": ORG_A, "plan": "pilot", "status": "none"}]
    assert repo.find_org_for_number("+15550100001") is None
    api.tables["organizations"] = [{"id": ORG_A, "status": "active"}]
    assert repo.find_org_for_number("+15550100001") == ORG_A
    assert repo.find_org_for_number("+15550199999") is None


@pytest.mark.parametrize(
    ("plan", "status", "answered"),
    [
        ("pilot", "none", True),
        ("standard", "active", True),
        ("standard", "trialing", True),
        ("standard", "past_due", True),
        ("standard", "none", False),
        ("standard", "incomplete", False),
        ("standard", "unpaid", False),
        ("standard", "canceled", False),
        ("standard", "paused", False),
    ],
)
def test_lapsed_organizations_are_answered_as_message_only_calls(repo, api, plan, status, answered):
    """In good standing: a normal call. Lapsed: still answered, but marked for a message-only call."""
    api.tables["phone_numbers"] = [{"e164": "+15550100001", "organization_id": ORG_A}]
    api.tables["organizations"] = [{"id": ORG_A, "status": "active"}]
    api.tables["billing_accounts"] = [{"organization_id": ORG_A, "plan": plan, "status": status}]
    assert repo.find_org_for_number("+15550100001") == ORG_A
    assert (ORG_A in repo.lapsed_orgs) is (not answered)


def test_no_billing_row_means_no_service_and_another_orgs_row_does_not_count(repo, api):
    api.tables["phone_numbers"] = [{"e164": "+15550100001", "organization_id": ORG_A}]
    api.tables["organizations"] = [{"id": ORG_A, "status": "active"}]
    api.tables["billing_accounts"] = [{"organization_id": ORG_B, "plan": "pilot", "status": "none"}]
    assert repo.find_org_for_number("+15550100001") is None


def test_finish_call_patches_only_that_call_in_that_organization(repo, api):
    repo.finish_call(ORG_A, "call-1", 95, "completed")
    method, url, _, body = api.requests[-1]
    assert method == "PATCH"
    assert f"organization_id=eq.{ORG_A}" in url and "id=eq.call-1" in url
    sent = json.loads(body)
    assert sent["duration_seconds"] == 95 and sent["outcome"] == "completed" and sent["ended_at"]
    with pytest.raises(ValueError):
        repo.finish_call("", "call-1", 1, "completed")
    with pytest.raises(ValueError):
        repo.finish_call(ORG_A, "", 1, "completed")



def test_unpublished_config_is_not_returned(repo, api):
    api.tables["receptionist_configs"] = [
        {"organization_id": ORG_A, "display_name": "A", "timezone": "America/Indiana/Indianapolis",
         "greeting": "Hi", "languages": ["en", "ar"], "version": 1, "published": False}]
    assert repo.get_published_config(ORG_A) is None


def test_save_message_maps_email_and_phone(repo, api):
    m1 = Message("", ORG_A, "Sam", "sam@example.com", "call back", "urgent")
    repo.save_message(m1)
    row = api.tables["messages"][0]
    assert row["callback_email"] == "sam@example.com" and row["callback_phone"] is None
    assert row["organization_id"] == ORG_A and row["urgency"] == "urgent"
    assert m1.id
    repo.save_message(Message("", ORG_A, "Lee", "+15550100003", "hi", "normal"))
    assert api.tables["messages"][1]["callback_phone"] == "+15550100003"


def test_transfer_attempt_stores_real_outcome(repo, api):
    repo.record_transfer_attempt(TransferAttempt(ORG_A, "c1", "not_attempted"))
    assert api.tables["transfer_attempts"][0]["status"] == "not_attempted"
    assert "call_id" not in api.tables["transfer_attempts"][0]  # no call id means none is sent


def test_transfer_attempt_keeps_its_call_and_sip_detail(repo, api):
    repo.record_transfer_attempt(TransferAttempt(ORG_A, "c1", "busy", call_id="call-1", detail="486 Busy Here"))
    row = api.tables["transfer_attempts"][0]
    assert row == {**row, "organization_id": ORG_A, "call_id": "call-1", "status": "busy", "detail": "486 Busy Here"}


def test_transfer_attempt_is_still_saved_on_a_database_without_the_detail_column(repo, api):
    calls = []

    def older_database(method, url, headers, body):
        calls.append(body)
        if len(calls) == 1:
            raise RuntimeError("column detail does not exist")
        return api(method, url, headers, body)

    repo._send = older_database
    repo.record_transfer_attempt(TransferAttempt(ORG_A, "c1", "busy", detail="486 Busy Here"))
    assert api.tables["transfer_attempts"][0]["status"] == "busy"
    assert "detail" not in api.tables["transfer_attempts"][0]


def test_service_key_only_in_headers_never_in_url(repo, api):
    repo.knowledge(ORG_A)
    for _, url, headers, _ in api.requests:
        assert "service-key-for-test" not in url
        assert headers["apikey"] == "service-key-for-test"


# -- which key, sent how ------------------------------------------------------------------------
def test_older_service_role_key_is_sent_as_a_token_too(api):
    repo = SupabaseRepository("https://example.supabase.co", "eyJhbGciOi.legacy.jwt", api)
    assert repo._headers["apikey"] == "eyJhbGciOi.legacy.jwt"
    assert repo._headers["Authorization"] == "Bearer eyJhbGciOi.legacy.jwt"


def test_new_secret_key_goes_in_the_apikey_header_only(api):
    repo = SupabaseRepository("https://example.supabase.co", "sb_secret_example_value", api)
    assert repo._headers["apikey"] == "sb_secret_example_value"
    assert "Authorization" not in repo._headers


def test_publishable_key_is_refused_with_a_clear_reason(api):
    with pytest.raises(ValueError, match="publishable"):
        SupabaseRepository("https://example.supabase.co", "sb_publishable_example_value", api)


# -- voice, description and unanswered questions ------------------------------------------------
def _config_row(**extra):
    return {
        "organization_id": ORG_A,
        "display_name": "Org A",
        "timezone": "America/Indiana/Indianapolis",
        "greeting": "Thank you for calling Org A. I am an AI assistant.",
        "languages": ["en", "ar"],
        "version": 1,
        "published": "true",  # the fake matches filters as text, the way the address carries them
        **extra,
    }


def test_config_carries_the_picked_voice_and_the_owner_description(repo, api):
    api.tables["receptionist_configs"] = [_config_row(voice="blake", about="Family run since 1998.")]
    config = repo.get_published_config(ORG_A)
    assert config.voice == "blake" and config.about == "Family run since 1998."


def test_config_from_an_older_database_gets_the_defaults(repo, api):
    api.tables["receptionist_configs"] = [_config_row()]
    config = repo.get_published_config(ORG_A)
    assert config.voice == "jacqueline" and config.about == ""
    api.tables["receptionist_configs"] = [_config_row(voice=None, about=None)]
    config = repo.get_published_config(ORG_A)
    assert config.voice == "jacqueline" and config.about == ""


def test_unanswered_question_goes_through_the_counting_function(repo, api):
    repo.record_gap(ORG_A, "Do you deliver? " + "x" * 400)
    method, url, headers, body = api.requests[-1]
    assert method == "POST" and url == "https://example.supabase.co/rest/v1/rpc/record_knowledge_gap"
    sent = json.loads(body)
    assert sent["p_org"] == ORG_A and sent["p_question"].startswith("Do you deliver?") and len(sent["p_question"]) == 200
    assert headers["apikey"] == "service-key-for-test"


def test_unanswered_question_needs_an_organization(repo):
    with pytest.raises(ValueError):
        repo.record_gap("", "Do you deliver?")


def _trial(days: float, limit: int = 3, status: str = "none") -> dict:
    from datetime import datetime, timedelta, timezone

    ends = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()
    return {"organization_id": ORG_A, "plan": "trial", "status": status, "trial_ends_at": ends, "trial_call_limit": limit}


@pytest.mark.parametrize(
    ("days", "calls_made", "answered"),
    [
        (5, 0, True),  # fresh trial
        (5, 2, True),  # calls left
        (5, 3, False),  # allowance used up
        (-1, 0, False),  # past its end date
    ],
)
def test_a_free_trial_answers_until_days_or_calls_run_out(repo, api, days, calls_made, answered):
    api.tables["phone_numbers"] = [{"e164": "+15550100001", "organization_id": ORG_A}]
    api.tables["organizations"] = [{"id": ORG_A, "status": "active"}]
    api.tables["billing_accounts"] = [_trial(days)]
    api.tables["calls"] = [{"id": f"c{i}", "organization_id": ORG_A} for i in range(calls_made)]
    # Another organization's calls never count against this trial.
    api.tables["calls"] += [{"id": f"x{i}", "organization_id": ORG_B} for i in range(10)]
    assert repo.find_org_for_number("+15550100001") == ORG_A
    assert (ORG_A in repo.lapsed_orgs) is (not answered)


def test_a_trial_that_was_paid_for_is_answered_whatever_the_dates(repo, api):
    api.tables["phone_numbers"] = [{"e164": "+15550100001", "organization_id": ORG_A}]
    api.tables["organizations"] = [{"id": ORG_A, "status": "active"}]
    api.tables["billing_accounts"] = [_trial(-30, status="active")]
    api.tables["calls"] = [{"id": f"c{i}", "organization_id": ORG_A} for i in range(99)]
    assert repo.find_org_for_number("+15550100001") == ORG_A


def test_a_trial_with_a_broken_end_date_is_not_answered(repo, api):
    api.tables["phone_numbers"] = [{"e164": "+15550100001", "organization_id": ORG_A}]
    api.tables["organizations"] = [{"id": ORG_A, "status": "active"}]
    api.tables["billing_accounts"] = [{**_trial(5), "trial_ends_at": None}]
    assert repo.find_org_for_number("+15550100001") == ORG_A
    assert ORG_A in repo.lapsed_orgs


def test_test_config_returns_a_draft_but_only_for_that_organization(repo, api):
    api.tables["receptionist_configs"] = [
        {"organization_id": ORG_A, "display_name": "A", "timezone": "America/Indiana/Indianapolis",
         "greeting": "Hi", "languages": ["en"], "version": 1, "published": False}]
    cfg = repo.get_test_config(ORG_A)
    assert cfg is not None and cfg.published is False and cfg.organization_name == "A"
    assert repo.get_test_config(ORG_B) is None


def test_test_config_needs_a_greeting(repo, api):
    api.tables["receptionist_configs"] = [
        {"organization_id": ORG_A, "display_name": "A", "timezone": "UTC", "greeting": "", "languages": ["en"], "version": 1}]
    assert repo.get_test_config(ORG_A) is None

class TestKnowledgeReading:
    """A call reads only approved knowledge, only the columns it uses, and every page of it."""

    def _rows(self, n):
        return [
            {"id": f"{i:05d}", "category": "note", "question": f"Q{i}", "answer": f"A{i}", "approved": True,
             "source": "", "updated_at": "2026-12-10T00:00:00+00:00", "valid_from": None, "valid_to": None, "event_type": None}
            for i in range(n)
        ]

    def test_reads_every_page_and_only_approved_columns(self):
        rows = self._rows(2500)
        seen = []

        def send(method, url, headers, body):
            query = parse_qs(urlparse(url).query)
            seen.append(query)
            start, size = int(query["offset"][0]), int(query["limit"][0])
            return rows[start : start + size]

        repo = SupabaseRepository("https://example.supabase.co", "service-key", transport=send)
        items = repo.knowledge(ORG_A)
        assert len(items) == 2500
        assert len(seen) == 3
        assert all(q["approved"] == ["eq.true"] for q in seen)
        assert "answer" in seen[0]["select"][0] and "*" not in seen[0]["select"][0]
