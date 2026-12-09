"""The voices a customer can pick, by the short name stored in their settings.

The ids are the voice provider's own, copied from LiveKit's suggested voices for LiveKit Inference
on docs.livekit.io, and for rakan and lulwa from Gradium's flagship voice list, which LiveKit says
it serves in full (read 2026-12-09; sources in docs/voices.md). A name that is not in this list
falls back to the default, so nothing stored in a customer's settings can point a call at an
arbitrary model.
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
    "sumayya": ("gradium/default", "UtUE9ngy90ge8Gh7"),
    "hamza": ("gradium/default", "gYbsUegByIyPiLpG"),
    "rakan": ("gradium/default", "bhy0BfTf4PCRtyEN"),
    "lulwa": ("gradium/default", "DjFqCfJnU00O0JE8"),
    "ara": ("xai/tts-1", "ara"),
    "rex": ("xai/tts-1", "rex"),
    "astra": ("rime/coda", "astra"),
    "hannah": ("fishaudio/s2.1-pro", "9a9cf47702da476aa4629e2506d4a857"),
    "adrian": ("fishaudio/s2.1-pro", "bf322df2096a46f18c579d0baa36f41d"),
}


def voice_for(name: str | None) -> tuple[str, str]:
    """The (model, voice id) for a stored name. Unknown or missing names get the default voice."""
    return VOICES.get((name or "").strip().lower(), VOICES[DEFAULT_VOICE])


def is_default(name: str | None) -> bool:
    return voice_for(name) == VOICES[DEFAULT_VOICE]


# For each voice model: the receptionist's language ("en" or "ar") -> the code that model is told,
# taken from the model's language list on docs.livekit.io (read 2026-12-09). A language is only
# here when the model lists it, so a voice is never told a language its model does not list.
# xai/tts-1 lists no plain "ar", only regional codes, so it is told Saudi Arabic (ar-SA).
# gradium/default lists no Arabic at all: its Arabic voices speak Arabic because the voice is
# recorded in Arabic, and LiveKit does not pass the language on to Gradium anyway.
# A voice on a model missing from here keeps whatever language it starts in.
SPEAKS: dict[str, dict[str, str]] = {
    "cartesia/sonic-3": {"en": "en", "ar": "ar"},
    "inworld/inworld-tts-2": {"en": "en", "ar": "ar"},
    "rime/coda": {"en": "en", "ar": "ar"},
    "fishaudio/s2.1-pro": {"en": "en", "ar": "ar"},
    "xai/tts-1": {"en": "en", "ar": "ar-SA"},
    "gradium/default": {"en": "en"},
}


def language_code(model: str | None, language: str) -> str | None:
    """The code this voice model is told for a language, or None when the model does not list it."""
    return SPEAKS.get((model or "").strip().lower(), {}).get(language)


def speaks(model: str | None, language: str) -> bool:
    """True when this voice model is listed as speaking this language."""
    return language_code(model, language) is not None
