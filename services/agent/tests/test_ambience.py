from hajib_agent.ambience import CHOICES, sound_plan
from hajib_agent.models import ReceptionistConfig


def test_off_and_unknown_are_silent():
    assert sound_plan("off") is None
    assert sound_plan(None) is None
    assert sound_plan("disco") is None


def test_office_and_busy_are_quiet():
    for choice in ("office", "busy", " Office "):
        plan = sound_plan(choice)
        assert plan is not None
        assert 0 < plan.room_volume <= 0.5
        assert 0 < plan.typing_volume <= 0.5


def test_clips_exist_in_livekit():
    from livekit.agents import BuiltinAudioClip

    for choice in CHOICES:
        plan = sound_plan(choice)
        if plan:
            assert BuiltinAudioClip[plan.room_clip].path()


def test_config_default_is_off():
    fields = ReceptionistConfig.__dataclass_fields__
    assert fields["background_sound"].default == "off"
