"""The voices a customer can pick, by the short name stored in their settings.

The ids are the voice provider's own, taken from LiveKit's published list of voices served through
LiveKit Inference (read 2026-12-08). A name that is not in this list falls back to the default, so
nothing stored in a customer's settings can point a call at an arbitrary model.
"""
from __future__ import annotations

DEFAULT_VOICE = "jacqueline"

# short name -> (model, voice id)
VOICES: dict[str, tuple[str, str]] = {
    "jacqueline": ("cartesia/sonic-3", "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc"),
    "blake": ("cartesia/sonic-3", "a167e0f3-df7e-4d52-a9c3-f949145efdab"),
    "robyn": ("cartesia/sonic-3", "f31cc6a7-c1e8-4764-980c-60a361443dd1"),
    "ashley": ("inworld/inworld-tts-2", "Ashley"),
    "edward": ("inworld/inworld-tts-2", "Edward"),
    "olivia": ("inworld/inworld-tts-2", "Olivia"),
}


def voice_for(name: str | None) -> tuple[str, str]:
    """The (model, voice id) for a stored name. Unknown or missing names get the default voice."""
    return VOICES.get((name or "").strip().lower(), VOICES[DEFAULT_VOICE])


def is_default(name: str | None) -> bool:
    return voice_for(name) == VOICES[DEFAULT_VOICE]


# Languages each voice model can speak, as LiveKit lists them (read 2026-12-08). The voice is only
# ever told a language its model is listed for. A voice on a model missing from here keeps
# whatever language it starts in.
SPEAKS = {
    "cartesia/sonic-3": ("en", "ar"),
    "inworld/inworld-tts-2": ("en", "ar"),
}


def speaks(model: str | None, language: str) -> bool:
    """True when this voice model is listed as speaking this language."""
    return language in SPEAKS.get((model or "").strip().lower(), ())
