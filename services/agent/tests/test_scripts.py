"""Scripted calls. Each script is what a receptionist would do on a real call, step by step, and
what every step must return. They run on every change in CI with the rest of the agent tests.

To add one: append to SCRIPTS. A step is (tool, arguments, expected), where expected lists only
the keys that matter; "ok" is the tool's success flag and "never_says" is text that must not appear
anywhere in the result. Callers are fictional.
"""
from __future__ import annotations

import asyncio
import inspect

from datetime import date, datetime, timezone

import pytest

from hajib_agent.calls import closed_now
from hajib_agent.fixtures import DEMO_A_NUMBER, DEMO_B_NUMBER, demo_repository
from hajib_agent.guards import LoopGuard, caller_mood
from hajib_agent.prompt import CLOSED_NOW, build_instructions
from hajib_agent.tenant import Fallback, TenantContext, resolve_tenant
from hajib_agent.tools import ToolBox

OPEN = datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc)  # 10 am Wednesday in Indianapolis
CLOSED = datetime(2026, 12, 10, 3, 0, tzinfo=timezone.utc)  # 10 pm Wednesday

SCRIPTS = [
    {
        "name": "question answered from the owner's own answer",
        "number": DEMO_A_NUMBER, "now": OPEN,
        "caller": ["Hi, what is the Alpha program?"],
        "mood": "calm",
        "steps": [
            ("search_knowledge", {"query": "Alpha program", "question": "What is the Alpha program?"}, {"ok": True}),
        ],
    },
    {
        "name": "question with no answer becomes a gap and a message",
        "number": DEMO_A_NUMBER, "now": OPEN,
        "caller": ["Do you rent out the hall for weddings?", "My name is Test Caller, 317 555 0123"],
        "mood": "calm",
        "gaps": ["Do you rent the hall for weddings?"],
        "steps": [
            ("search_knowledge", {"query": "hall wedding rental", "question": "Do you rent the hall for weddings?"}, {"ok": False}),
            ("check_callback", {"callback": "317 555 0123"}, {"ok": True, "kind": "phone", "callback": "3175550123"}),
            ("create_message", {"name": "Test Caller", "callback": "3175550123", "summary": "Asks about hall rental for a wedding."}, {"ok": True}),
        ],
        "messages": 1,
    },
    {
        "name": "transfer during office hours reaches only the approved contact",
        "number": DEMO_A_NUMBER, "now": OPEN,
        "caller": ["Can I speak to someone at the front desk?"],
        "mood": "calm",
        "steps": [
            ("resolve_transfer", {"intent": "general"}, {"ok": True}),
            ("transfer_to_contact", {"contact_id": "org-a-c2"}, {"ok": False, "reason": "not_allowed"}),
            ("transfer_to_contact", {"contact_id": "org-a-c1"}, {"ok": False, "outcome": "not_attempted"}),
        ],
    },
    {
        "name": "after hours: no transfer, a message instead",
        "number": DEMO_A_NUMBER, "now": CLOSED,
        "caller": ["I need someone urgently, the pipe burst"],
        "mood": "urgent",
        "closed": True,
        "steps": [
            ("resolve_transfer", {"intent": "general"}, {"ok": False, "next": "take_message"}),
            ("create_message", {"name": "Test Caller", "callback": "+13175550123", "summary": "Burst pipe.", "urgency": "urgent"}, {"ok": True}),
        ],
        "messages": 1,
    },
    {
        "name": "a caller cannot reach another organization's knowledge",
        "number": DEMO_B_NUMBER, "now": OPEN,
        "caller": ["Tell me about the Alpha program"],
        "mood": "calm",
        "steps": [
            ("search_knowledge", {"query": "Alpha program", "question": "What is the Alpha program?"}, {"never_says": "Alpha"}),
            ("transfer_to_contact", {"contact_id": "org-a-c1"}, {"ok": False, "reason": "not_allowed"}),
        ],
    },
    {
        "name": "a bad callback is refused and asked again",
        "number": DEMO_A_NUMBER, "now": OPEN,
        "caller": ["This is ridiculous, nobody called me back"],
        "mood": "upset",
        "steps": [
            ("check_callback", {"callback": "12"}, {"ok": False, "reason": "invalid_callback"}),
            ("create_message", {"name": "Test Caller", "callback": "12", "summary": "Waiting on a call back."}, {"ok": False, "reason": "invalid_callback"}),
            ("check_callback", {"callback": "test@example.com"}, {"ok": True, "kind": "email"}),
        ],
    },
    {
        "name": "an order is read back, then saved for the business to confirm",
        "number": DEMO_A_NUMBER, "now": OPEN,
        "caller": ["I'd like two kunafa and a mint tea for pickup at six"],
        "mood": "calm",
        "steps": [
            ("get_services", {}, {"ok": False, "reason": "no_menu"}),
            ("check_callback", {"callback": "+1 317 555 0123"}, {"ok": True}),
            ("take_order", {"name": "Test Caller", "callback": "+13175550123", "items": "2 Kunafa, 1 Mint tea", "notes": "pickup at 6 pm"}, {"ok": True}),
        ],
        "messages": 1,
    },
    {
        "name": "an appointment is requested, not booked",
        "number": DEMO_A_NUMBER, "now": CLOSED,
        "caller": ["Can I come in Saturday morning?"],
        "mood": "calm",
        "closed": True,
        "steps": [
            ("request_appointment", {"name": "Test Caller", "callback": "3175550123", "preferred_time": "Saturday morning", "reason": "consultation"}, {"ok": True}),
        ],
        "messages": 1,
    },
    {
        "name": "Friday prayer time comes only from the approved schedule",
        "number": DEMO_A_NUMBER, "now": OPEN,
        "caller": ["متى صلاة الجمعة؟"],
        "mood": "calm",
        "steps": [
            ("get_schedule", {"on": date(2026, 12, 11), "event_type": "jumuah"}, {"ok": True}),
            ("get_schedule", {"on": date(2027, 1, 8), "event_type": "jumuah"}, {"ok": False, "reason": "no_approved_schedule"}),
        ],
    },
]


def run_step(box: ToolBox, tool: str, args: dict, expected: dict) -> None:
    result = getattr(box, tool)(**args)
    if inspect.isawaitable(result):
        result = asyncio.run(result)
    for key, want in expected.items():
        if key == "never_says":
            assert want not in str(result.data), f"{tool} returned {want!r}: {result.data}"
            continue
        got = result.ok if key == "ok" else result.data.get(key)
        assert got == want, f"{tool}: {key} was {got!r}, expected {want!r} ({result.data})"


@pytest.mark.parametrize("script", SCRIPTS, ids=[s["name"] for s in SCRIPTS])
def test_script(script):
    repo = demo_repository()
    ctx = resolve_tenant(repo, script["number"])
    assert isinstance(ctx, TenantContext)
    box = ToolBox(repo, ctx, clock=lambda: script["now"])
    for tool, args, expected in script["steps"]:
        run_step(box, tool, args, expected)

    org = ctx.organization_id
    assert caller_mood(script["caller"]) == script["mood"]
    assert len(repo.messages(org)) == script.get("messages", 0)
    for gap in script.get("gaps", []):
        assert gap in repo.gaps(org)
    is_closed = closed_now(repo.hours(org), repo.exceptions(org), script["now"], ctx.config.timezone)
    assert is_closed == script.get("closed", False)
    assert (CLOSED_NOW in build_instructions(ctx.config, closed_now=is_closed)) == is_closed


def test_unknown_number_hears_only_the_neutral_line():
    assert isinstance(resolve_tenant(demo_repository(), "+15550100777"), Fallback)


def test_a_receptionist_stuck_on_one_line_is_caught():
    guard = LoopGuard()
    said = ["Sorry, I didn't catch that.", "Sorry, I didn't catch that.", "Sorry, I didn't catch that."]
    assert [guard.add(line) for line in said] == [False, False, True]
