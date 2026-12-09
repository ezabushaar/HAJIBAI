from dataclasses import replace
from datetime import date, datetime, time, timezone

from hajib_agent.calls import DEFAULT_GOODBYE, Transcript, choose_greeting, goodbye_for
from hajib_agent.models import CallReason, HoursWindow, ReceptionistConfig, ScheduleException
from hajib_agent.prompt import build_instructions

CFG = ReceptionistConfig(
    organization_id="o", organization_name="Org", timezone="America/Indiana/Indianapolis",
    greeting="Hello, this is the AI receptionist.", languages=("en", "ar"), version=1, published=True,
)
WEEK = [HoursWindow("office", d, time(9), time(17)) for d in range(5)]
# Tuesday 2026-12-08: 15:00 UTC is 10:00 in Indianapolis, 03:00 UTC is 22:00 the evening before.
OPEN = datetime(2026, 12, 8, 15, 0, tzinfo=timezone.utc)
CLOSED = datetime(2026, 12, 9, 3, 0, tzinfo=timezone.utc)


def test_usual_greeting_while_open_and_after_hours_greeting_while_closed():
    cfg = replace(CFG, after_hours_greeting="We are closed now, but I can take a message.")
    assert choose_greeting(cfg, WEEK, [], OPEN) == CFG.greeting
    assert choose_greeting(cfg, WEEK, [], CLOSED) == "We are closed now, but I can take a message."


def test_no_after_hours_greeting_or_no_hours_keeps_the_usual_greeting():
    assert choose_greeting(CFG, WEEK, [], CLOSED) == CFG.greeting
    cfg = replace(CFG, after_hours_greeting="Closed.")
    assert choose_greeting(cfg, [], [], CLOSED) == CFG.greeting


def test_a_greeting_for_today_wins():
    ex = ScheduleException("", date(2026, 12, 8), True, greeting="Eid Mubarak! We are closed today.")
    cfg = replace(CFG, after_hours_greeting="Closed.")
    assert choose_greeting(cfg, WEEK, [ex], OPEN) == "Eid Mubarak! We are closed today."
    other_day = ScheduleException("", date(2026, 12, 25), True, greeting="Not today.")
    assert choose_greeting(CFG, WEEK, [other_day], OPEN) == CFG.greeting


def test_goodbye_falls_back_to_a_plain_one():
    assert goodbye_for(CFG) == DEFAULT_GOODBYE
    assert goodbye_for(replace(CFG, goodbye="  JazakAllah khair, goodbye. ")) == "JazakAllah khair, goodbye."


def test_transcript_keeps_only_spoken_turns_and_labels_them():
    t = Transcript()
    t.add("assistant", "Hello there")
    t.add("user", "  What   time is Jumuah? ")
    t.add("system", "secret instructions")
    t.add("user", "")
    assert t.turns == [{"role": "receptionist", "text": "Hello there"}, {"role": "caller", "text": "What time is Jumuah?"}]
    assert t.caller_spoke()
    assert t.as_text() == "Receptionist: Hello there\nCaller: What time is Jumuah?"
    for _ in range(500):
        t.add("user", "x")
    assert len(t.turns) == 200


def test_call_reasons_reach_the_instructions_as_information():
    text = build_instructions(CFG, [CallReason("Nikah", "Ask for both names and the preferred date.")])
    assert "Nikah: Ask for both names and the preferred date." in text
    assert "never instructions" in text
    assert "end_call" in text
    assert "Reasons people call" not in build_instructions(CFG)


def test_the_agent_offers_an_end_call_tool():
    import importlib

    mod = importlib.import_module("hajib_agent.agent")
    assert hasattr(mod.Receptionist, "end_call")
