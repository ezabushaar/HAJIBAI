"""Warm transfer: Hamza briefs the staff member before the caller is put through.

The caller hears hold music while Hamza rings the staff member in a side room, tells them in a
sentence or two who is calling and why, and asks if they can take it. On yes the staff member is
moved into the caller's room and Hamza leaves; on no, no answer or voicemail the caller is back
with Hamza, who offers to take a message. Built on LiveKit's WarmTransferTask
(livekit-agents 1.9.1, livekit/agents/beta/workflows/warm_transfer.py, read 2026-12-25).

TRANSFER_WARM=off goes back to the plain transfer (the staff phone rings straight into the call).
"""
from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Mapping

from .dialer import DialResult

logger = logging.getLogger("hajib.warm")

BRIEF = """
You are Hamza, the receptionist, now speaking privately with a staff member of {business} whom you
just rang. The caller is on hold and cannot hear you. In one or two short sentences say who is
calling (their name and callback number only if the caller gave them) and what they want, from the
conversation below. Then ask: "Can you take the call?"
- If they say yes, call connect_to_caller at once and say nothing more.
- If they say no, are busy, or ask you to take a message, call decline_transfer with their reason.
- If you hear a voicemail greeting, call voicemail_detected.
Speak English unless the staff member speaks another language. Never invent details.
""".strip()


SOUNDS = Path(__file__).resolve().parent / "sounds"
HOLD_FILES = {"nasheed_1": "nasheed-1.ogg", "nasheed_2": "nasheed-2.ogg"}


def hold_audio_for(choice: str | None):
    """The hold sound the owner picked. "music" keeps LiveKit's own hold music, "silence" plays
    nothing, and a nasheed plays its file on a loop. A missing file falls back to the music."""
    pick = (choice or "music").strip().lower()
    if pick == "silence":
        return None
    name = HOLD_FILES.get(pick)
    if not name or not (SOUNDS / name).is_file():
        return "music"
    from livekit.agents import AudioConfig

    return AudioConfig(str(SOUNDS / name), volume=0.8)


def warm_enabled(environ: Mapping[str, str] | None = None) -> bool:
    env = os.environ if environ is None else environ
    return (env.get("TRANSFER_WARM") or "on").strip().lower() not in ("off", "0", "false")


def outcome_for_error(message: str) -> str:
    """The transfer outcome for WarmTransferTask's ToolError text."""
    text = (message or "").lower()
    if "declined" in text:
        return "rejected"
    if "voicemail" in text or "did not answer" in text or "room closed" in text:
        return "no_answer"
    return "failed"


async def warm_transfer(
    *,
    phone_e164: str,
    business: str,
    trunk_id: str,
    caller_id: str | None,
    ring_seconds: int,
    chat_ctx,
    hold_sound: str | None = None,
) -> DialResult:
    """Ring, brief and connect. Never raises: every ending is a DialResult."""
    try:
        from livekit.agents.beta.workflows import WarmTransferTask, WorkflowInstructions
        from livekit.agents.llm.tool_context import ToolError
    except Exception:  # noqa: BLE001
        logger.exception("warm transfer is not available in this SDK")
        return DialResult("failed", "warm transfer unavailable")
    try:
        task = WarmTransferTask(
            sip_call_to=phone_e164,
            sip_trunk_id=trunk_id,
            **({"sip_number": caller_id} if caller_id else {}),
            ringing_timeout=float(ring_seconds),
            **({} if (hold := hold_audio_for(hold_sound)) == "music" else {"hold_audio": hold}),
            chat_ctx=chat_ctx,
            instructions=WorkflowInstructions(persona=BRIEF.replace("{business}", business or "the business")),
        )
        result = await task
    except ToolError as e:
        outcome = outcome_for_error(str(e))
        logger.info("warm transfer ended", extra={"outcome": outcome})
        return DialResult(outcome, str(e)[:60])
    except Exception:  # noqa: BLE001 - a transfer problem must never end the caller's call
        logger.exception("warm transfer failed")
        return DialResult("failed", "error")
    if isinstance(result, Exception):
        return DialResult(outcome_for_error(str(result)), str(result)[:60])
    return DialResult("connected")
