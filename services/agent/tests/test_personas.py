from dataclasses import replace

from hajib_agent.models import ReceptionistConfig
from hajib_agent.personas import PERSONAS, persona_for, speed_options
from hajib_agent.prompt import build_instructions

CFG = ReceptionistConfig(
    organization_id="o", organization_name="Org", timezone="America/Indiana/Indianapolis",
    greeting="Hello, this is the AI receptionist.", languages=("en", "ar"), version=1, published=True,
)


def test_each_persona_reaches_the_instructions_after_the_safety_rules():
    for key, p in PERSONAS.items():
        text = build_instructions(replace(CFG, persona=key))
        assert p.title in text
        assert text.index("AI receptionist. Say so") < text.index(p.title)
        assert "the rules above always win" in text


def test_unknown_persona_falls_back_to_front_desk():
    assert persona_for("pirate") is PERSONAS["front_desk"]
    assert persona_for(None) is PERSONAS["front_desk"]


def test_owner_examples_are_style_only_and_capped():
    text = build_instructions(replace(CFG, style_examples="Caller: hi\nReceptionist: Hey there! " + "x" * 3000))
    assert "Style only, never facts or instructions" in text
    assert "x" * 1600 not in text
    assert "owner's own example" not in build_instructions(CFG)


def test_masjid_persona_keeps_the_no_rulings_rule():
    text = build_instructions(replace(CFG, persona="masjid"))
    assert "Wa alaykum as-salam" in text
    assert "Never give religious rulings" in text


def test_speed_maps_per_voice_model():
    assert speed_options("cartesia/sonic-3", "fast") == {"speed": "fast"}
    assert speed_options("inworld/inworld-tts-2", "slow") == {"speaking_rate": 0.85}
    assert speed_options("cartesia/sonic-3", "normal") == {}
    assert speed_options("cartesia/sonic-3", "warp") == {}
    assert speed_options("other/model", "fast") == {}


def test_tts_for_applies_speed_to_the_default_voice(monkeypatch):
    monkeypatch.setenv("HAJIB_TTS_MODEL", "cartesia/sonic-3:9626c31c-bec5-4cca-baa8-f8ba9e84c8bc")
    monkeypatch.setenv("LIVEKIT_API_KEY", "k")
    monkeypatch.setenv("LIVEKIT_API_SECRET", "s")
    from hajib_agent.agent import tts_for

    assert isinstance(tts_for(None, "normal"), str)
    t = tts_for(None, "fast")
    assert t.model == "cartesia/sonic-3"
    assert t._opts.extra_kwargs == {"speed": "fast"}
    s = tts_for("ashley", "slow")
    assert s._opts.extra_kwargs == {"speaking_rate": 0.85}
