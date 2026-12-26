import json

from hajib_agent.chat import CHAT_RULES, chat_greeting, chat_job


def test_chat_job_needs_chat_mode_and_uuid():
    org = "26426dbf-52c3-421c-aa54-f8d3e00f3c44"
    assert chat_job(json.dumps({"mode": "chat", "org_id": org})) == org
    assert chat_job(json.dumps({"mode": "web_test", "org_id": org})) is None
    assert chat_job(json.dumps({"mode": "chat", "org_id": "nope"})) is None
    assert chat_job("not json") is None and chat_job(None) is None


def test_greeting_and_rules():
    assert "Acme" in chat_greeting("Acme")
    assert "Acme" in chat_greeting("Acme", "ar")
    assert "text chat" in CHAT_RULES
