"""Have the receptionist call your own phone, as a test.

Run by the "Test call me" GitHub workflow, which the owner starts by hand with their number. It
creates a private room, sends the receptionist into it for the chosen organization (in test mode,
so nothing is logged and the call stops after 3 minutes), then dials the number through the
outbound trunk. US and Canada numbers only.

    python services/agent/scripts/test_call_me.py --to +13175550101 --org <uuid> --from +16292967244
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
import uuid

E164_NANP = re.compile(r"^\+1[2-9]\d{2}[2-9]\d{6}$")
UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
DEFAULT_TRUNK = "ST_FmiHSwLPfKdg"
PAID_AREAS = {"900", "976"}


def clean_number(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 10:
        digits = "1" + digits
    number = "+" + digits
    if not E164_NANP.match(number):
        raise ValueError("Use a US or Canada number, like +13175550101")
    area = number[2:5]
    if area in PAID_AREAS or area[1:] == "11":
        raise ValueError("Premium and service numbers (900, 976, N11) are not called")
    return number


def masked(number: str) -> str:
    return number[:2] + "*" * (len(number) - 6) + number[-4:]


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--to", required=True)
    ap.add_argument("--org", required=True)
    ap.add_argument("--from", dest="from_number", required=True)
    ap.add_argument("--trunk", default=os.environ.get("HAJIB_OUTBOUND_TRUNK_ID") or DEFAULT_TRUNK)
    args = ap.parse_args()
    try:
        to = clean_number(args.to)
        sender = clean_number(args.from_number)
    except ValueError as e:
        print(f"Stopped: {e}")
        return 2
    org = args.org.strip().lower()
    if not UUID.match(org):
        print("Stopped: the organization id is not valid")
        return 2

    from livekit import api

    room = f"phone-test-{uuid.uuid4()}"
    lk = api.LiveKitAPI()  # LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET from the environment
    try:
        await lk.room.create_room(api.CreateRoomRequest(name=room, empty_timeout=60, departure_timeout=5, max_participants=4))
        await lk.agent_dispatch.create_dispatch(
            api.CreateAgentDispatchRequest(
                agent_name="hajib-receptionist",
                room=room,
                metadata=json.dumps({"mode": "phone_test", "org_id": org}),
            )
        )
        print(f"Calling {masked(to)} from {sender} through {args.trunk}...")
        await lk.sip.create_sip_participant(
            api.CreateSIPParticipantRequest(
                sip_trunk_id=args.trunk,
                sip_call_to=to,
                sip_number=sender,
                room_name=room,
                participant_identity="test-callee",
                participant_name="Test call",
                wait_until_answered=True,
            )
        )
        print("Answered. The receptionist is talking to you now. The call ends by itself after 3 minutes.")
        return 0
    except Exception as e:  # report the reason in plain words, never a key
        message = str(e)
        for secret in (os.environ.get("LIVEKIT_API_KEY"), os.environ.get("LIVEKIT_API_SECRET")):
            if secret:
                message = message.replace(secret, "***")
        print(f"The call did not go through: {message[:400]}")
        return 1
    finally:
        await lk.aclose()


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
