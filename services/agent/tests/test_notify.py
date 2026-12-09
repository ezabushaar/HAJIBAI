"""Waking the staff notification sender after a message is saved. No network, no secrets."""
from __future__ import annotations

import pytest

from hajib_agent.models import Message
from hajib_agent.notify import make_sender_kick, sender_kick_from_env
from hajib_agent.supabase_repo import SupabaseRepository

ORG_A = "aaaaaaaa-0000-0000-0000-000000000001"
URL = "https://hajib.example/api/notifications/send"


def run_now(fn):
    fn()


def test_kick_posts_to_the_sender_with_the_secret_and_no_message_content():
    sent = []
    kick = make_sender_kick(URL, "test-secret", post=lambda url, headers: sent.append((url, headers)), start=run_now)
    kick()
    assert sent == [(URL, {"Authorization": "Bearer test-secret"})]


def test_a_failing_kick_never_raises():
    def boom(url, headers):
        raise OSError("connection refused")

    make_sender_kick(URL, "test-secret", post=boom, start=run_now)()


def test_refuses_a_plain_http_address():
    with pytest.raises(ValueError):
        make_sender_kick("http://hajib.example/api/notifications/send", "s")


def test_no_kick_without_both_settings(monkeypatch):
    monkeypatch.delenv("NOTIFY_SENDER_URL", raising=False)
    monkeypatch.delenv("NOTIFY_SENDER_SECRET", raising=False)
    assert sender_kick_from_env() is None
    monkeypatch.setenv("NOTIFY_SENDER_URL", URL)
    assert sender_kick_from_env() is None
    monkeypatch.setenv("NOTIFY_SENDER_SECRET", "s")
    assert sender_kick_from_env() is not None


class Api:
    def __call__(self, method, url, headers, body):
        return [{"id": "11111111-0000-0000-0000-000000000001"}]


def test_saving_a_message_wakes_the_sender_after_it_is_stored():
    woken = []
    repo = SupabaseRepository("https://example.supabase.co", "service-key-for-test", Api(), on_message_saved=lambda: woken.append(1))
    assert repo.save_message(Message("", ORG_A, "Sam", "+15550100003", "call back", "normal"))
    assert woken == [1]


def test_a_broken_wake_up_does_not_lose_the_message():
    def boom():
        raise RuntimeError("no")

    repo = SupabaseRepository("https://example.supabase.co", "service-key-for-test", Api(), on_message_saved=boom)
    assert repo.save_message(Message("", ORG_A, "Sam", "+15550100003", "call back", "normal"))
