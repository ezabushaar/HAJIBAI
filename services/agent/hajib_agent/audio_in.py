"""How the receptionist hears the caller: LiveKit noise cancellation on the incoming audio.

Phone callers get the model tuned for phone audio (cars, kitchens, street noise, other voices);
a browser test call gets the general one. Cancellation runs on LiveKit Cloud only; if the model
cannot load, the call goes on with plain audio.
"""

from __future__ import annotations

import logging

logger = logging.getLogger("hajib.audio_in")


def _is_phone(participant) -> bool:  # noqa: ANN001 - rtc.Participant
    from livekit import rtc

    return getattr(participant, "kind", None) == rtc.ParticipantKind.PARTICIPANT_KIND_SIP


def noise_filter(params):  # noqa: ANN001 - room_io.NoiseCancellationParams
    """Pick the filter for one caller's audio track. None means plain audio."""
    try:
        from livekit.plugins import noise_cancellation

        return noise_cancellation.BVCTelephony() if _is_phone(params.participant) else noise_cancellation.BVC()
    except Exception:
        logger.exception("noise cancellation unavailable; using plain audio")
        return None


def room_options():
    """Room settings for session.start, or None to keep LiveKit's defaults."""
    if _disabled():
        return None
    try:
        from livekit.agents import room_io

        return room_io.RoomOptions(audio_input=room_io.AudioInputOptions(noise_cancellation=noise_filter))
    except Exception:
        logger.exception("could not set up noise cancellation; using plain audio")
        return None


def _disabled() -> bool:
    import os

    return os.environ.get("HAJIB_NOISE_CANCELLATION", "on").strip().lower() in ("off", "0", "false")
