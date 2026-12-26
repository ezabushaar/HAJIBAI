"""Outbound transfer adapter.

Two dialers. NoCarrierDialer is the default: it never dials and reports the real outcome, nothing
was attempted. LiveKitDialer dials an approved staff number into the caller's own room through a
LiveKit SIP outbound trunk and waits until it is answered (CreateSIPParticipant with
wait_until_answered). Real dialing needs two settings: ALLOW_REAL_OUTBOUND=true and
LIVEKIT_SIP_OUTBOUND_TRUNK_ID. Without both, every call uses NoCarrierDialer.

The agent must never tell a caller that someone was reached unless a dialer returns "connected".
Docs read on 2026-12-09: https://docs.livekit.io/telephony/making-calls/outbound-calls.md
(call outcomes and SIP codes) and https://docs.livekit.io/reference/telephony/sip-api.md.
"""
from __future__ import annotations

import asyncio
import logging
import os
import re
import time
import uuid
from dataclasses import dataclass
from typing import Callable, Mapping, Protocol

logger = logging.getLogger("hajib.dialer")

OUTCOMES = {"connected", "busy", "no_answer", "rejected", "failed", "not_attempted"}

# How long a staff phone may ring. LiveKit allows up to 80 seconds; a caller on hold should not
# wait anywhere near that long.
DEFAULT_RING_SECONDS = 25
MIN_RING_SECONDS = 10
MAX_RING_SECONDS = 60


@dataclass(frozen=True)
class DialResult:
    outcome: str  # one of OUTCOMES
    detail: str = ""  # short reason for the owner, such as "486 Busy Here". Never a phone number.


class Dialer(Protocol):
    live: bool  # False means this dialer never dials

    async def dial(self, organization_id: str, phone_e164: str) -> DialResult: ...


class NoCarrierDialer:
    """The switch is off. Nothing is dialed, and that is what gets reported."""

    live = False

    async def dial(self, organization_id: str, phone_e164: str, identity: str | None = None) -> DialResult:
        return DialResult("not_attempted", "transfer switched off")


def outcome_for_sip_status(code: int | None) -> str:
    """What a SIP final response means for the caller. Codes from the LiveKit outbound calls page."""
    if code in (486, 600):
        return "busy"
    if code in (403, 603):
        return "rejected"
    if code in (408, 480, 487):
        return "no_answer"
    return "failed"


_DIGITS = re.compile(r"\+?\d[\d \-()]{5,}\d")


def _clean(text: str) -> str:
    """A short detail with any run of digits that could be a phone number taken out."""
    return _DIGITS.sub("[number]", " ".join(str(text).split()))[:80]


class LiveKitDialer:
    """Rings an approved staff number into the caller's room and waits for an answer.

    When the staff member answers they are in the same room as the caller and the two can talk.
    The receptionist then leaves (see agent.py). The staff number is hidden from room attributes.
    """

    live = True

    def __init__(
        self,
        sip,  # livekit.api SipService, normally JobContext.api.sip
        room_name: str,
        trunk_id: str,
        ring_seconds: int = DEFAULT_RING_SECONDS,
        monotonic: Callable[[], float] = time.monotonic,
        caller_id: str | None = None,
    ) -> None:
        self._sip = sip
        self._room = room_name
        self._trunk = trunk_id
        # The number staff see when their phone rings: the business's own number, when the trunk
        # can send it (it is on the same carrier). None: the trunk's own number.
        self.caller_id = caller_id
        self.ring_seconds = max(MIN_RING_SECONDS, min(MAX_RING_SECONDS, int(ring_seconds)))
        self._monotonic = monotonic
        self.participant_identity = ""  # set once a staff member answered

    async def dial(self, organization_id: str, phone_e164: str, identity: str | None = None) -> DialResult:
        from livekit import api

        identity = identity or f"staff-{uuid.uuid4().hex[:12]}"
        request = api.CreateSIPParticipantRequest(
            sip_trunk_id=self._trunk,
            sip_call_to=phone_e164,
            room_name=self._room,
            participant_identity=identity,
            participant_name="Staff",
            wait_until_answered=True,
            hide_phone_number=True,
            **({"sip_number": self.caller_id} if self.caller_id else {}),
        )
        request.ringing_timeout.seconds = self.ring_seconds
        started = self._monotonic()
        try:
            await self._sip.create_sip_participant(request)
        except api.SipCallError as e:
            code = e.sip_status_code
            outcome = outcome_for_sip_status(code)
            # LiveKit ends an unanswered ring with 486 by default, so a "busy" at the end of the
            # ring time is really no answer.
            if outcome == "busy" and self._monotonic() - started >= self.ring_seconds - 1:
                outcome = "no_answer"
            detail = f"{code} {e.sip_status or ''}".strip() if code is not None else (e.sip_transfer_reason or e.code)
            logger.info("transfer dial ended", extra={"outcome": outcome, "sip_status_code": code})
            return DialResult(outcome, _clean(detail))
        except api.ServerError as e:
            logger.warning("transfer dial refused", extra={"code": e.code})
            return DialResult("failed", _clean(e.code))
        except asyncio.TimeoutError:
            return DialResult("no_answer", "timed out")
        except Exception:  # noqa: BLE001 - a dialing problem must never end the caller's call
            logger.exception("transfer dial failed")
            return DialResult("failed", "error")
        self.participant_identity = identity
        return DialResult("connected")


def _switch_on(value: str | None) -> bool:
    return (value or "").strip().lower() in ("1", "true")


CARRIERS = ("twilio", "telnyx")


def outbound_trunk_for(carrier: str | None, environ: Mapping[str, str]) -> tuple[str | None, bool]:
    """(trunk id, same carrier) for a business number on this carrier.

    Each carrier has its own outbound trunk: LIVEKIT_SIP_OUTBOUND_TRUNK_ID for Twilio (the first
    one, kept as is) and LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX for Telnyx. A carrier only lets a
    trunk send numbers it owns as caller ID, so "same carrier" says whether the business's own
    number can be shown. A Telnyx number with no Telnyx trunk still transfers, over the Twilio
    trunk, showing that trunk's number.
    """
    twilio = (environ.get("LIVEKIT_SIP_OUTBOUND_TRUNK_ID") or "").strip() or None
    telnyx = (environ.get("LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX") or "").strip() or None
    if carrier == "telnyx":
        return (telnyx, True) if telnyx else (twilio, False)
    return (twilio, True) if twilio else (None, False)


def dialer_from_env(
    sip,
    room_name: str,
    environ: Mapping[str, str] | None = None,
    carrier: str | None = None,
    business_number: str | None = None,
) -> Dialer:
    """The dialer for one call. Real dialing only with ALLOW_REAL_OUTBOUND and an outbound trunk.

    carrier and business_number are the dialed number's: the trunk is picked by carrier, and staff
    see the business number when that trunk is on the same carrier.
    """
    env = os.environ if environ is None else environ
    if not _switch_on(env.get("ALLOW_REAL_OUTBOUND")):
        return NoCarrierDialer()
    trunk, same = outbound_trunk_for(carrier, env)
    if not trunk:
        logger.warning("ALLOW_REAL_OUTBOUND is on but there is no outbound trunk: transfer stays off")
        return NoCarrierDialer()
    ring = env.get("TRANSFER_RING_SECONDS") or ""
    return LiveKitDialer(
        sip,
        room_name,
        trunk,
        int(ring) if ring.strip().isdigit() else DEFAULT_RING_SECONDS,
        caller_id=business_number if same and business_number else None,
    )
