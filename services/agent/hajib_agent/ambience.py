"""Room sound under the receptionist's voice: a calm office or a busy floor, plus soft typing while it thinks.

The owner picks it on the Smart features page. The sound only goes to the caller; it never reaches
the speech recognizer, so it cannot confuse what the caller said.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

logger = logging.getLogger("hajib.ambience")

CHOICES = ("off", "office", "busy")


@dataclass(frozen=True)
class SoundPlan:
    room_clip: str  # a BuiltinAudioClip name
    room_volume: float
    typing_volume: float


# Quiet on purpose: the caller should notice a real room, never strain to hear the voice.
_PLANS = {
    "office": SoundPlan("OFFICE_AMBIENCE", 0.45, 0.5),
    "busy": SoundPlan("CROWDED_ROOM", 0.22, 0.45),
}


def sound_plan(choice: str | None) -> SoundPlan | None:
    """The sound for the owner's choice, or None for silence (also for anything unknown)."""
    return _PLANS.get((choice or "off").strip().lower())


async def start_room_sound(choice: str | None, room, session):  # noqa: ANN001 - livekit types
    """Start the room sound for this call. Returns the player, or None. Never breaks the call."""
    plan = sound_plan(choice)
    if plan is None:
        return None
    try:
        from livekit.agents import AudioConfig, BackgroundAudioPlayer, BuiltinAudioClip

        player = BackgroundAudioPlayer(
            ambient_sound=AudioConfig(BuiltinAudioClip[plan.room_clip], volume=plan.room_volume),
            thinking_sound=[
                AudioConfig(BuiltinAudioClip.KEYBOARD_TYPING, volume=plan.typing_volume, probability=0.6),
                AudioConfig(BuiltinAudioClip.KEYBOARD_TYPING2, volume=plan.typing_volume * 0.9, probability=0.4),
            ],
        )
        await player.start(room=room, agent_session=session)
        return player
    except Exception:
        logger.exception("could not start the room sound; the call goes on without it")
        return None
