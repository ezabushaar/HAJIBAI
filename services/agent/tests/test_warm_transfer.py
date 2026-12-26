"""Warm transfer: staff are briefed before the caller is put through."""
import asyncio

from hajib_agent.dialer import DialResult
from hajib_agent.warm import BRIEF, outcome_for_error, warm_enabled


def test_warm_is_on_unless_switched_off():
    assert warm_enabled({})
    assert warm_enabled({"TRANSFER_WARM": "on"})
    assert not warm_enabled({"TRANSFER_WARM": "off"})


def test_endings_map_to_outcomes():
    assert outcome_for_error("human agent declined to connect: busy") == "rejected"
    assert outcome_for_error("voicemail detected") == "no_answer"
    assert outcome_for_error("supervisor did not answer") == "no_answer"
    assert outcome_for_error("could not dial human agent") == "failed"


def test_the_brief_asks_before_connecting():
    assert "Can you take the call?" in BRIEF and "connect_to_caller" in BRIEF and "decline_transfer" in BRIEF


def test_the_toolbox_uses_the_warm_connect_when_given():
    from hajib_agent import tools

    called = {}

    async def connect(phone):
        called["phone"] = phone
        return DialResult("connected")

    class Contact:
        id = "c1"; enabled = True; approved = True; phone_e164 = "+13135550100"; label = "Office clerk"; handles = ""; is_default = True

    class Repo:
        def contacts(self, org):
            return [Contact()]

        def record_transfer_attempt(self, attempt):
            called["recorded"] = attempt.outcome

    class LiveDialer:
        live = True

    box = tools.ToolBox.__new__(tools.ToolBox)
    box._repo, box._org, box._dialer = Repo(), "org", LiveDialer()
    box._resolved, box._dial_attempts, box.call_id = {"c1"}, 0, None
    result = asyncio.run(box.transfer_to_contact("c1", connect=connect))
    assert result.ok and called == {"phone": "+13135550100", "recorded": "connected"}
