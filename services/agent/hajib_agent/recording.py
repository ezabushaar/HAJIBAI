"""Opt-in call recording with LiveKit Egress.

Audio only, mixed (both sides), saved as OGG to an S3-compatible bucket: the Supabase storage
bucket "recordings" through its S3 endpoint. Runs only when the organization turned recording on
AND the platform has the bucket keys (RECORDING_S3_*). Never raises: a recording problem must never
end or delay a call.
"""

from __future__ import annotations

import logging
import os

logger = logging.getLogger("hajib.recording")

KEYS = ("RECORDING_S3_ACCESS_KEY", "RECORDING_S3_SECRET", "RECORDING_S3_ENDPOINT", "RECORDING_S3_REGION")


def recording_ready(environ=os.environ) -> bool:
    return all((environ.get(k) or "").strip() for k in KEYS)


def recording_path(org: str, call_id: str) -> str:
    return f"{org}/{call_id}.ogg"


def egress_request(room: str, path: str, environ=os.environ):
    from livekit import api

    return api.RoomCompositeEgressRequest(
        room_name=room,
        audio_only=True,
        file_outputs=[
            api.EncodedFileOutput(
                file_type=api.EncodedFileType.OGG,
                filepath=path,
                s3=api.S3Upload(
                    access_key=environ["RECORDING_S3_ACCESS_KEY"],
                    secret=environ["RECORDING_S3_SECRET"],
                    endpoint=environ["RECORDING_S3_ENDPOINT"],
                    region=environ["RECORDING_S3_REGION"],
                    bucket=environ.get("RECORDING_S3_BUCKET") or "recordings",
                    force_path_style=True,
                ),
            )
        ],
    )


async def start_recording(lkapi, room: str, org: str, call_id: str, environ=os.environ) -> str | None:
    """Starts the recording and returns the file's path in the bucket, or None."""
    if not (call_id and recording_ready(environ)):
        return None
    path = recording_path(org, call_id)
    try:
        await lkapi.egress.start_room_composite_egress(egress_request(room, path, environ))
        return path
    except Exception:  # noqa: BLE001
        logger.exception("could not start the recording")
        return None
