import os
from types import SimpleNamespace

import pytest

from hajib_agent import agent, audio_in


@pytest.fixture(autouse=True)
def models(monkeypatch):
    monkeypatch.setenv("HAJIB_STT_MODEL", "deepgram/nova-3:multi")
    monkeypatch.setenv("HAJIB_LLM_MODEL", "openai/gpt-4.1-mini")
    monkeypatch.setenv("LIVEKIT_API_KEY", "key")
    monkeypatch.setenv("LIVEKIT_API_SECRET", "secret")
    monkeypatch.delenv("HAJIB_STT_BACKUP", raising=False)
    monkeypatch.delenv("HAJIB_LLM_BACKUP", raising=False)


def test_backups_come_from_another_provider():
    from livekit.agents import inference, llm

    assert isinstance(agent.stt_with_backup(), inference.STT)
    adapter = agent.llm_with_backup()
    assert isinstance(adapter, llm.FallbackAdapter)


def test_backup_can_be_turned_off(monkeypatch):
    monkeypatch.setenv("HAJIB_STT_BACKUP", "off")
    monkeypatch.setenv("HAJIB_LLM_BACKUP", "off")
    # The old Deepgram test default is moved up to the multilingual listener.
    assert agent.stt_with_backup() == agent.MULTILINGUAL_STT
    assert agent.llm_with_backup() == "openai/gpt-4.1-mini"


def test_backup_same_as_primary_is_ignored(monkeypatch):
    monkeypatch.setenv("HAJIB_LLM_BACKUP", "openai/gpt-4.1-mini")
    assert agent.llm_with_backup() == "openai/gpt-4.1-mini"


def test_backup_models_are_known_to_livekit():
    import typing

    import livekit.agents.inference.llm as L
    import livekit.agents.inference.stt as S

    def names(t):
        out = []
        for a in typing.get_args(t):
            out += names(a) if typing.get_args(a) else [a]
        return out

    assert agent.DEFAULT_STT_BACKUP.split(":")[0] in names(S.STTModels)
    assert agent.MULTILINGUAL_STT in names(S.STTModels)
    assert agent.DEFAULT_LLM_BACKUP in names(L.LLMModels)


def test_phone_callers_get_the_phone_noise_model():
    from livekit import rtc
    from livekit.plugins import noise_cancellation

    phone = SimpleNamespace(participant=SimpleNamespace(kind=rtc.ParticipantKind.PARTICIPANT_KIND_SIP), track=None)
    web = SimpleNamespace(participant=SimpleNamespace(kind=rtc.ParticipantKind.PARTICIPANT_KIND_STANDARD), track=None)
    assert type(audio_in.noise_filter(phone)) is type(noise_cancellation.BVCTelephony())
    assert type(audio_in.noise_filter(web)) is type(noise_cancellation.BVC())


def test_noise_cancellation_can_be_turned_off(monkeypatch):
    assert audio_in.room_options() is not None
    monkeypatch.setenv("HAJIB_NOISE_CANCELLATION", "off")
    assert audio_in.room_options() is None


def test_the_listener_hears_arabic_urdu_and_turkish_and_its_backup_is_another_provider(monkeypatch):
    monkeypatch.setenv("HAJIB_STT_BACKUP", "off")
    monkeypatch.setenv("HAJIB_STT_MODEL", "deepgram/nova-3:multi")
    assert agent.stt_with_backup() == "assemblyai/universal-3-6-pro"
    # A model chosen on purpose is kept.
    monkeypatch.setenv("HAJIB_STT_MODEL", "deepgram/nova-3:en")
    assert agent.stt_with_backup() == "deepgram/nova-3:en"
    assert agent.MULTILINGUAL_STT.split("/")[0] != agent.DEFAULT_STT_BACKUP.split("/")[0]
