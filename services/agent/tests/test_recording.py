import asyncio

from hajib_agent import recording
from hajib_agent.speech import PHRASES

ENV = {
    "RECORDING_S3_ACCESS_KEY": "a",
    "RECORDING_S3_SECRET": "s",
    "RECORDING_S3_ENDPOINT": "https://x.supabase.co/storage/v1/s3",
    "RECORDING_S3_REGION": "us-east-1",
}


def test_ready_needs_every_key():
    assert recording.recording_ready(ENV)
    assert not recording.recording_ready({**ENV, "RECORDING_S3_SECRET": ""})


def test_request_is_audio_only_ogg_in_org_folder():
    req = recording.egress_request("room1", recording.recording_path("org", "call"), ENV)
    assert req.audio_only and req.room_name == "room1"
    out = req.file_outputs[0]
    assert out.filepath == "org/call.ogg" and out.s3.bucket == "recordings" and out.s3.force_path_style


def test_failure_is_soft():
    class Api:
        class egress:
            @staticmethod
            async def start_room_composite_egress(req):
                raise RuntimeError("down")

    assert asyncio.run(recording.start_recording(Api, "r", "o", "c", ENV)) is None
    assert asyncio.run(recording.start_recording(Api, "r", "o", "c", {})) is None


def test_recorded_line_in_every_language():
    assert set(PHRASES["recorded"]) >= {"en", "ar", "es", "fr", "tr", "ur", "hi", "fa", "so"}
