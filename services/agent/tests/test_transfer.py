"""Live transfer to a person: only approved contacts, real outcomes, a message when it fails.

No network. The LiveKit SIP service is a fake that records what it was asked to do.
"""
from __future__ import annotations

import asyncio
import contextlib
from datetime import datetime, timezone

import pytest
from livekit import api

from hajib_agent.dialer import (
    DialResult,
    LiveKitDialer,
    NoCarrierDialer,
    dialer_from_env,
    outcome_for_sip_status,
)
from hajib_agent.fixtures import DEMO_A_NUMBER, demo_repository
from hajib_agent.models import RoutingRule
from hajib_agent.speech import PHRASES
from hajib_agent.tenant import TenantContext, resolve_tenant
from hajib_agent.tools import MAX_TRANSFER_ATTEMPTS, ToolBox

OPEN = datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc)  # Wednesday 10:00 in Indianapolis


def run(coro):
    return asyncio.run(coro)


class SpyDialer:
    """Records every number it is asked to dial. Never dials anything."""

    def __init__(self, result: DialResult | Exception = DialResult("connected"), live: bool = True) -> None:
        self.live = live
        self.result = result
        self.dialed: list[tuple[str, str]] = []

    async def dial(self, organization_id: str, phone_e164: str) -> DialResult:
        self.dialed.append((organization_id, phone_e164))
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


@pytest.fixture
def repo():
    return demo_repository()


def box(repo, dialer):
    ctx = resolve_tenant(repo, DEMO_A_NUMBER)
    assert isinstance(ctx, TenantContext)
    return ToolBox(repo, ctx, dialer=dialer, clock=lambda: OPEN)


class TestOnlyApprovedContacts:
    def test_a_number_the_caller_says_is_never_dialed(self, repo):
        spy = SpyDialer()
        b = box(repo, spy)
        b.resolve_transfer("general")
        for said in ("+15551234567", "3175550123", "tel:+15551234567", "sip:+15551234567@example.com"):
            r = run(b.transfer_to_contact(said))
            assert not r.ok and r.data["reason"] == "not_allowed"
        assert spy.dialed == []
        assert repo.transfer_attempts("org-a") == []

    def test_nothing_is_dialed_before_resolve_transfer(self, repo):
        spy = SpyDialer()
        r = run(box(repo, spy).transfer_to_contact("org-a-c1"))
        assert r.data["reason"] == "not_allowed" and spy.dialed == []

    def test_an_unapproved_contact_is_never_dialed(self, repo):
        spy = SpyDialer()
        b = box(repo, spy)
        b.resolve_transfer("general")
        assert run(b.transfer_to_contact("org-a-c2")).data["reason"] == "not_allowed"
        assert spy.dialed == []

    def test_another_organizations_contact_is_never_dialed(self, repo):
        spy = SpyDialer()
        b = box(repo, spy)
        b.resolve_transfer("general")
        assert run(b.transfer_to_contact("org-b-c1")).data["reason"] == "not_allowed"
        assert spy.dialed == []

    def test_a_contact_switched_off_after_resolve_is_not_dialed(self, repo):
        spy = SpyDialer()
        b = box(repo, spy)
        b.resolve_transfer("general")
        org = repo.org("org-a")
        org.contacts = [c if c.id != "org-a-c1" else type(c)(c.id, c.label, c.phone_e164, False, True) for c in org.contacts]
        assert run(b.transfer_to_contact("org-a-c1")).data["reason"] == "not_allowed"
        assert spy.dialed == []

    def test_dials_the_stored_number_of_the_approved_contact(self, repo):
        spy = SpyDialer(DialResult("connected"))
        b = box(repo, spy)
        b.resolve_transfer("general")
        r = run(b.transfer_to_contact("org-a-c1"))
        assert r.ok and r.data["outcome"] == "connected" and r.data["contact"] == "Front desk"
        assert spy.dialed == [("org-a", "+15550100991")]
        assert "+1555" not in str(r.data)  # the number never reaches the model
        assert [a.outcome for a in repo.transfer_attempts("org-a")] == ["connected"]
        assert repo.transfer_attempts("org-b") == []

    def test_an_unknown_intent_uses_the_general_list(self, repo):
        r = box(repo, SpyDialer()).resolve_transfer("billing")
        assert r.ok and [c["id"] for c in r.data["contacts"]] == ["org-a-c1"]

    def test_a_specific_intent_wins_over_the_general_list(self, repo):
        repo.org("org-a").rules.append(RoutingRule("billing", 1, ("org-a-c1",), None))
        repo.org("org-a").rules[0] = RoutingRule("general", 1, (), "office")
        r = box(repo, SpyDialer()).resolve_transfer("billing")
        assert r.ok and [c["id"] for c in r.data["contacts"]] == ["org-a-c1"]


class TestSwitchOff:
    def test_no_dial_when_the_switch_is_off(self, repo):
        spy = SpyDialer(live=False)
        b = box(repo, spy)
        assert b.resolve_transfer("general").data["transfer_available"] is False
        r = run(b.transfer_to_contact("org-a-c1"))
        assert not r.ok
        assert r.data["outcome"] == "not_attempted" and r.data["reason"] == "transfer_unavailable"
        assert r.data["next"] == "take_message"
        assert spy.dialed == []
        assert [a.outcome for a in repo.transfer_attempts("org-a")] == ["not_attempted"]

    def test_resolve_says_transfer_is_available_when_on(self, repo):
        assert box(repo, SpyDialer()).resolve_transfer("general").data["transfer_available"] is True

    def test_the_default_dialer_never_dials(self, repo):
        assert NoCarrierDialer().live is False
        assert run(NoCarrierDialer().dial("org-a", "+15550100991")).outcome == "not_attempted"

    @pytest.mark.parametrize(
        "env",
        [
            {},
            {"ALLOW_REAL_OUTBOUND": "false", "LIVEKIT_SIP_OUTBOUND_TRUNK_ID": "ST_abc"},
            {"ALLOW_REAL_OUTBOUND": "0", "LIVEKIT_SIP_OUTBOUND_TRUNK_ID": "ST_abc"},
            {"ALLOW_REAL_OUTBOUND": "yes please", "LIVEKIT_SIP_OUTBOUND_TRUNK_ID": "ST_abc"},
            {"ALLOW_REAL_OUTBOUND": "true"},
            {"ALLOW_REAL_OUTBOUND": "true", "LIVEKIT_SIP_OUTBOUND_TRUNK_ID": "  "},
        ],
    )
    def test_settings_that_keep_the_switch_off(self, env):
        assert isinstance(dialer_from_env(FakeSip(), "room-1", env), NoCarrierDialer)

    @pytest.mark.parametrize("flag", ["true", "TRUE", "1"])
    def test_both_settings_turn_real_dialing_on(self, flag):
        d = dialer_from_env(FakeSip(), "room-1", {"ALLOW_REAL_OUTBOUND": flag, "LIVEKIT_SIP_OUTBOUND_TRUNK_ID": "ST_abc"})
        assert isinstance(d, LiveKitDialer) and d.live is True


class TestFailureFallsBackToAMessage:
    @pytest.mark.parametrize("outcome", ["busy", "no_answer", "rejected", "failed"])
    def test_a_failed_dial_says_so_and_asks_for_a_message(self, repo, outcome):
        b = box(repo, SpyDialer(DialResult(outcome, "486 Busy Here")))
        b.resolve_transfer("general")
        r = run(b.transfer_to_contact("org-a-c1"))
        assert not r.ok and r.data["outcome"] == outcome and r.data["next"] == "take_message"
        assert "connected" not in r.data.get("say", "")
        attempt = repo.transfer_attempts("org-a")[0]
        assert attempt.outcome == outcome and attempt.detail == "486 Busy Here"
        # The message is still taken after the failed transfer.
        assert b.create_message("Sam", "+13175550123", "Wants the front desk to call back").ok

    def test_an_error_while_dialing_is_a_failure_not_a_crash(self, repo):
        b = box(repo, SpyDialer(RuntimeError("network down")))
        b.resolve_transfer("general")
        r = run(b.transfer_to_contact("org-a-c1"))
        assert not r.ok and r.data["outcome"] == "failed" and r.data["next"] == "take_message"
        assert repo.transfer_attempts("org-a")[0].outcome == "failed"

    def test_an_unknown_outcome_is_recorded_as_failed(self, repo):
        b = box(repo, SpyDialer(DialResult("maybe")))
        b.resolve_transfer("general")
        assert run(b.transfer_to_contact("org-a-c1")).data["outcome"] == "failed"

    def test_a_database_error_does_not_hide_the_outcome(self, repo):
        b = box(repo, SpyDialer(DialResult("busy")))
        b.resolve_transfer("general")

        def broken(_attempt):
            raise RuntimeError("database down")

        repo.record_transfer_attempt = broken
        r = run(b.transfer_to_contact("org-a-c1"))
        assert r.data["outcome"] == "busy" and r.data["next"] == "take_message"

    def test_attempts_per_call_are_capped(self, repo):
        spy = SpyDialer(DialResult("no_answer"))
        b = box(repo, spy)
        b.resolve_transfer("general")
        for _ in range(MAX_TRANSFER_ATTEMPTS):
            run(b.transfer_to_contact("org-a-c1"))
        r = run(b.transfer_to_contact("org-a-c1"))
        assert r.data["reason"] == "too_many_attempts" and r.data["next"] == "take_message"
        assert len(spy.dialed) == MAX_TRANSFER_ATTEMPTS

    def test_the_call_id_is_kept_on_the_attempt(self, repo):
        b = box(repo, SpyDialer(DialResult("busy")))
        b.call_id = "call-123"
        b.resolve_transfer("general")
        run(b.transfer_to_contact("org-a-c1"))
        assert repo.transfer_attempts("org-a")[0].call_id == "call-123"

    def test_the_hold_line_runs_only_while_really_dialing(self, repo):
        entered: list[str] = []

        @contextlib.asynccontextmanager
        async def hold():
            entered.append("in")
            yield

        b = box(repo, SpyDialer(DialResult("busy")))
        b.resolve_transfer("general")
        run(b.transfer_to_contact("+15551234567", while_dialing=hold))
        assert entered == []
        run(b.transfer_to_contact("org-a-c1", while_dialing=hold))
        assert entered == ["in"]

        off = box(repo, SpyDialer(live=False))
        off.resolve_transfer("general")
        run(off.transfer_to_contact("org-a-c1", while_dialing=hold))
        assert entered == ["in"]


# --- LiveKit dialer ---------------------------------------------------------------------------


class FakeSip:
    def __init__(self, error: Exception | None = None) -> None:
        self.error = error
        self.requests: list[api.CreateSIPParticipantRequest] = []

    async def create_sip_participant(self, create, *, timeout=None, trunk_id=None, outbound_trunk_config=None):
        self.requests.append(create)
        if self.error is not None:
            raise self.error
        return api.SIPParticipantInfo(participant_id="PA_1", participant_identity=create.participant_identity, room_name=create.room_name)


def sip_error(code: int, phrase: str) -> api.SipCallError:
    return api.SipCallError("unavailable", phrase, status=503, metadata={"sip_status_code": str(code), "sip_status": phrase})


class TestLiveKitDialer:
    def test_dials_into_the_callers_room_through_the_outbound_trunk(self):
        sip = FakeSip()
        d = LiveKitDialer(sip, "call-room", "ST_trunk", ring_seconds=20)
        out = run(d.dial("org-a", "+15550100991"))
        assert out.outcome == "connected"
        req = sip.requests[0]
        assert req.sip_trunk_id == "ST_trunk" and req.sip_call_to == "+15550100991" and req.room_name == "call-room"
        assert req.wait_until_answered is True
        assert req.hide_phone_number is True  # the staff number stays out of room attributes
        assert req.ringing_timeout.seconds == 20
        assert req.participant_identity.startswith("staff-")
        assert "+1555" not in req.participant_identity and "+1555" not in req.participant_name

    def test_ring_time_stays_inside_the_limit(self):
        assert LiveKitDialer(FakeSip(), "r", "t", ring_seconds=500).ring_seconds == 60
        assert LiveKitDialer(FakeSip(), "r", "t", ring_seconds=1).ring_seconds == 10

    @pytest.mark.parametrize(
        "code,outcome",
        [(486, "busy"), (600, "busy"), (603, "rejected"), (403, "rejected"), (408, "no_answer"), (480, "no_answer"), (487, "no_answer"), (503, "failed"), (None, "failed")],
    )
    def test_sip_status_codes(self, code, outcome):
        assert outcome_for_sip_status(code) == outcome

    def test_a_busy_line_is_reported_as_busy(self):
        out = run(LiveKitDialer(FakeSip(sip_error(486, "Busy Here")), "r", "t").dial("org-a", "+15550100991"))
        assert out.outcome == "busy" and out.detail == "486 Busy Here"

    def test_busy_at_the_end_of_the_ring_time_is_no_answer(self):
        clock = iter([0.0, 25.0])
        d = LiveKitDialer(FakeSip(sip_error(486, "Busy Here")), "r", "t", ring_seconds=25, monotonic=lambda: next(clock))
        assert run(d.dial("org-a", "+15550100991")).outcome == "no_answer"

    def test_a_declined_call_is_reported_as_rejected(self):
        out = run(LiveKitDialer(FakeSip(sip_error(603, "Decline")), "r", "t").dial("org-a", "+15550100991"))
        assert out.outcome == "rejected"

    def test_a_server_error_is_a_failure(self):
        err = api.ServerError("permission_denied", "no sip grant", status=403)
        out = run(LiveKitDialer(FakeSip(err), "r", "t").dial("org-a", "+15550100991"))
        assert out.outcome == "failed" and out.detail == "permission_denied"

    def test_a_timeout_is_no_answer(self):
        out = run(LiveKitDialer(FakeSip(asyncio.TimeoutError()), "r", "t").dial("org-a", "+15550100991"))
        assert out.outcome == "no_answer"

    def test_the_detail_never_carries_the_number(self):
        err = api.SipCallError("unavailable", "x", status=503, metadata={"sip_status_code": "404", "sip_status": "Not Found +15550100991"})
        out = run(LiveKitDialer(FakeSip(err), "r", "t").dial("org-a", "+15550100991"))
        assert "+15550100991" not in out.detail and "15550100991" not in out.detail


def test_transfer_lines_exist_in_english_and_arabic():
    for name in ("transfer_hold", "transfer_still_ringing", "transfer_connected"):
        assert PHRASES[name]["en"] and PHRASES[name]["ar"]


def test_the_voice_agent_can_hand_the_call_over():
    import inspect

    from hajib_agent import agent

    assert "hand_over" in inspect.signature(agent.Receptionist.__init__).parameters


class TestTransferByReason:
    """Each person can say what calls they take; the model sees that, and who the default is. Never numbers."""

    def test_handles_and_default_are_offered_default_first(self, repo):
        from dataclasses import replace

        ctx = resolve_tenant(repo, DEMO_A_NUMBER)
        contacts = repo.contacts(ctx.organization_id)
        orders = replace(contacts[0], id="orders", label="Orders desk", handles="new or existing orders")
        boss = replace(contacts[0], id="boss", label="Owner", handles="", is_default=True)
        repo.contacts = lambda _org: [orders, boss]  # type: ignore[method-assign]
        repo.rules = lambda _org: [RoutingRule("general", 1, ("orders", "boss"), None)]  # type: ignore[method-assign]
        result = box(repo, SpyDialer()).resolve_transfer("general")
        assert result.ok
        offered = result.data["contacts"]
        assert offered[0] == {"id": "boss", "label": "Owner", "default": True}
        assert offered[1] == {"id": "orders", "label": "Orders desk", "handles": "new or existing orders"}
        assert all("phone" not in str(o) and "+1" not in str(o) for o in offered)


def test_prompt_asks_reason_first_only_when_on():
    from dataclasses import replace

    from hajib_agent.fixtures import demo_repository
    from hajib_agent.prompt import build_instructions

    repo = demo_repository()
    ctx = resolve_tenant(repo, DEMO_A_NUMBER)
    cfg = repo.get_published_config(ctx.organization_id)
    on = build_instructions(cfg)
    off = build_instructions(replace(cfg, ask_reason_first=False))
    assert "first ask in a few words what the call is about" in on
    assert "first ask in a few words" not in off
    assert "handles" in on and "default" in on
