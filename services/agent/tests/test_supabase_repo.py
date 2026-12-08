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
    assert repo.find_org_for_number("+15550100001") is None
    api.tables["organizations"] = [{"id": ORG_A, "status": "active"}]
    assert repo.find_org_for_number("+15550100001") == ORG_A
    assert repo.find_org_for_number("+15550199999") is None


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


def test_service_key_only_in_headers_never_in_url(repo, api):
    repo.knowledge(ORG_A)
    for _, url, headers, _ in api.requests:
        assert "service-key-for-test" not in url
        assert headers["apikey"] == "service-key-for-test"
