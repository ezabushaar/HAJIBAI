from hajib_agent import agent
from hajib_agent.voices import ELEVEN_MODEL, language_code, voice_for


def test_eleven_voices_are_known():
    for name in ("corbin", "christian", "tiffany", "hope", "jessica", "fahad", "maryam", "hadi", "ghaida", "salma"):
        assert voice_for(name)[0] == ELEVEN_MODEL
    assert language_code(ELEVEN_MODEL, "ar") == "ar"


import pytest


@pytest.fixture(autouse=True)
def _livekit_env(monkeypatch):
    monkeypatch.setenv("LIVEKIT_API_KEY", "test")
    monkeypatch.setenv("LIVEKIT_API_SECRET", "test")
    monkeypatch.setenv("LIVEKIT_URL", "wss://example.invalid")


def test_no_key_plays_default(monkeypatch):
    monkeypatch.setenv("HAJIB_TTS_MODEL", "cartesia/sonic-3:9626c31c-bec5-4cca-baa8-f8ba9e84c8bc")
    monkeypatch.delenv("ELEVEN_API_KEY", raising=False)
    t = agent.tts_for("fahad")
    assert type(t).__name__ == "TTS" and "inference" in type(t).__module__


def test_key_uses_elevenlabs_with_stand_by(monkeypatch):
    monkeypatch.setenv("HAJIB_TTS_MODEL", "cartesia/sonic-3:9626c31c-bec5-4cca-baa8-f8ba9e84c8bc")
    monkeypatch.setenv("ELEVEN_API_KEY", "test-not-a-real-key")
    t = agent.tts_for("fahad")
    assert type(t).__name__ == "FallbackAdapter"


def test_eleven_uses_raw_audio(monkeypatch):
    """PCM, not the plugin's default low-bitrate MP3, so the voice stays clean on the phone."""
    monkeypatch.setenv("HAJIB_TTS_MODEL", "cartesia/sonic-3:9626c31c-bec5-4cca-baa8-f8ba9e84c8bc")
    monkeypatch.setenv("ELEVEN_API_KEY", "test-not-a-real-key")
    t = agent.tts_for("fahad")
    primary = t._tts_instances[0] if hasattr(t, "_tts_instances") else t.tts[0]
    assert primary._opts.encoding == "pcm_24000"
    assert primary._opts.model == "eleven_turbo_v2_5"
