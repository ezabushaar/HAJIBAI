"""Usage cap at the start of a call: the check, failing open, and what a limited call does."""
from __future__ import annotations

import asyncio
import json
import logging
import time
from urllib.parse import urlparse

from hajib_agent.speech import PHRASES
from hajib_agent.supabase_repo import SupabaseRepository
from hajib_agent.usage import (
    LIMITED_MAX_MINUTES,
    UsageCheck,
    apply_usage,
    check_usage,
    parse_usage,
)

ORG_A = "aaaaaaaa-0000-0000-0000-000000000001"
ORG_B = "bbbbbbbb-0000-0000-0000-000000000002"


def row(**over):
    base = {
        "period_start": "2026-11-20T00:00:00+00:00",
        "period_end": "2026-12-20T00:00:00+00:00",
        "used_seconds": 0,
        "unfinished_calls": 0,
        "allowance_minutes": 100,
        "allowance_source": "plan",
        "at_limit": "limited",
        "state": "ok",
    }
    base.update(over)
    return base


# -- reading the database row ---------------------------------------------------------------------

def test_over_with_the_default_setting_is_limited():
    u = parse_usage([row(state="over", used_seconds=6100)])
    assert u.state == "over" and u.limited


def test_over_with_continue_is_not_limited():
    assert not parse_usage([row(state="over", at_limit="continue")]).limited


def test_an_unknown_behavior_is_read_as_the_safe_default():
    assert parse_usage([row(state="over", at_limit="something_new")]).limited


def test_below_the_limit_or_without_a_cap_is_not_limited():
    for state in ("ok", "warning", "no_cap"):
        assert not parse_usage([row(state=state)]).limited


def test_no_row_or_a_strange_row_answers_normally():
    assert parse_usage([]) == UsageCheck()
    assert parse_usage(None) == UsageCheck()
    assert not parse_usage([{"state": "exploded"}]).limited


# -- the check at call start fails open -----------------------------------------------------------

def test_check_returns_the_result():
    got = asyncio.run(check_usage(lambda org: UsageCheck(state="over"), ORG_A))
    assert got.state == "over"


def test_check_without_support_answers_normally():
    assert asyncio.run(check_usage(None, ORG_A)) == UsageCheck()


def test_a_database_error_answers_normally_and_logs_why(caplog):
    def broken(org):
        raise OSError("connection refused")

    with caplog.at_level(logging.WARNING, logger="hajib.usage"):
        got = asyncio.run(check_usage(broken, ORG_A))
    assert got == UsageCheck() and not got.limited
    assert "fail open" in caplog.text


def test_a_slow_database_answers_normally_without_waiting_for_it(caplog):
    def slow(org):
        time.sleep(0.5)
        return UsageCheck(state="over")

    started = time.monotonic()
    with caplog.at_level(logging.WARNING, logger="hajib.usage"):
        got = asyncio.run(check_usage(slow, ORG_A, timeout=0.05))
    assert not got.limited
    assert "fail open" in caplog.text
    # asyncio.run waits for the worker thread at shutdown, so only check the check itself was not blocked long.
    assert time.monotonic() - started < 2.0


# -- what a limited call does ---------------------------------------------------------------------

def test_a_normal_call_is_unchanged():
    out = apply_usage(UsageCheck(state="warning"), "INSTR", "Hello, this is an AI receptionist.", 15, "en")
    assert out == ("INSTR", "Hello, this is an AI receptionist.", 15)


def test_a_limited_call_still_greets_says_it_is_limited_and_offers_a_message():
    instr, greeting, minutes = apply_usage(UsageCheck(state="over"), "INSTR", "Hello, this is an AI receptionist.", 15, "en")
    assert greeting.startswith("Hello, this is an AI receptionist.")
    assert PHRASES["limited"]["en"] in greeting
    assert instr.startswith("INSTR")
    assert "limited" in instr and "create_message" in instr and "end_call" in instr
    assert minutes == LIMITED_MAX_MINUTES


def test_a_limited_call_speaks_arabic_when_the_greeting_language_is_arabic():
    _, greeting, _ = apply_usage(UsageCheck(state="over"), "I", "مرحبا", 15, "ar")
    assert PHRASES["limited"]["ar"] in greeting


def test_a_limited_call_never_gets_longer_than_the_owner_allowed():
    assert apply_usage(UsageCheck(state="over"), "I", "G", 2, "en")[2] == 2


def test_limited_lines_have_no_em_dash():
    for lines in (PHRASES["limited"],):
        for text in lines.values():
            assert "\u2014" not in text
    assert "\u2014" not in apply_usage(UsageCheck(state="over"), "", "G", 15, "en")[0]


# -- the Supabase adapter --------------------------------------------------------------------------

class FakeRpc:
    def __init__(self, rows_by_org):
        self.rows_by_org = rows_by_org
        self.requests = []

    def __call__(self, method, url, headers, body):
        self.requests.append((method, url, body))
        assert urlparse(url).path.endswith("/rest/v1/rpc/usage_check")
        org = json.loads(body)["p_org"]
        return self.rows_by_org.get(org, [])


def test_usage_check_asks_for_one_organization_only():
    api = FakeRpc({ORG_A: [row(state="over")], ORG_B: [row(state="ok")]})
    repo = SupabaseRepository("https://example.supabase.co", "service-key-for-test", api)
    assert repo.usage_check(ORG_A).limited
    assert not repo.usage_check(ORG_B).limited
    assert [json.loads(b)["p_org"] for _, _, b in api.requests] == [ORG_A, ORG_B]
    assert all(m == "POST" for m, _, _ in api.requests)


def test_usage_check_refuses_an_empty_organization():
    import pytest

    repo = SupabaseRepository("https://example.supabase.co", "service-key-for-test", FakeRpc({}))
    with pytest.raises(ValueError):
        repo.usage_check("")
