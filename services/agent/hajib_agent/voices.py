"""The voices a customer can pick, by the short name stored in their settings.

The ids are the voice provider's own, copied from LiveKit's suggested voices for LiveKit Inference
on docs.livekit.io, and for rakan and lulwa from Gradium's flagship voice list, which LiveKit says
it serves in full (read 2026-12-09; sources in docs/voices.md). A name that is not in this list
falls back to the default, so nothing stored in a customer's settings can point a call at an
arbitrary model.
"""
from __future__ import annotations

DEFAULT_VOICE = "jacqueline"

# The ElevenLabs model used through the platform's own ElevenLabs key: fast, multilingual, for calls.
ELEVEN_PREFIX = "elevenlabs-direct/"
# Eleven v4 Turbo: built for live calls (~100 ms), 90+ languages, same price as Turbo v2.5
# ($0.04 per 1,000 characters, read 2026-12-25). Turbo v2.5 had no Urdu, Persian or Somali.
ELEVEN_MODEL = ELEVEN_PREFIX + "eleven_v4_turbo"


def is_eleven(model: str | None) -> bool:
    return (model or "").startswith(ELEVEN_PREFIX)

# short name -> (model, voice id)
VOICES: dict[str, tuple[str, str]] = {
    "jacqueline": ("cartesia/sonic-3", "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc"),
    "blake": ("cartesia/sonic-3", "a167e0f3-df7e-4d52-a9c3-f949145efdab"),
    "ashley": ("inworld/inworld-tts-2", "Ashley"),
    "edward": ("inworld/inworld-tts-2", "Edward"),
    "sumayya": ("gradium/default", "UtUE9ngy90ge8Gh7"),
    "hamza": ("gradium/default", "gYbsUegByIyPiLpG"),
    "rakan": ("gradium/default", "bhy0BfTf4PCRtyEN"),
    "lulwa": ("gradium/default", "DjFqCfJnU00O0JE8"),
    # ElevenLabs voices, billed to the platform's own ElevenLabs account (ELEVEN_API_KEY), not to
    # LiveKit Inference. Ids from the ElevenLabs voice library, read 2026-12-15 (5 English, 5 Arabic; each speaks both). Without the key a
    # call with one of these voices plays the default voice instead.
    "corbin": ("elevenlabs-direct/eleven_v4_turbo", "gkzMTGftNvqnHNRByqnX"),
    "christian": ("elevenlabs-direct/eleven_v4_turbo", "IDnQ7bZayM4vuzVVjGRe"),
    "tiffany": ("elevenlabs-direct/eleven_v4_turbo", "6fLd3vCll0LutxnciLI8"),
    "hope": ("elevenlabs-direct/eleven_v4_turbo", "OYTbf65OHHFELVut7v2H"),
    "jessica": ("elevenlabs-direct/eleven_v4_turbo", "cgSgspJ2msm6clMCkdW9"),
    "fahad": ("elevenlabs-direct/eleven_v4_turbo", "rpGHcNQJvO8dFNNFNj1v"),
    "maryam": ("elevenlabs-direct/eleven_v4_turbo", "aMmeBf0lzDYlouyfqNjh"),
    "hadi": ("elevenlabs-direct/eleven_v4_turbo", "IYnFszSKzmym2OstwHS0"),
    "ghaida": ("elevenlabs-direct/eleven_v4_turbo", "Wim44P0dU9HtjyzNnFsv"),
    "salma": ("elevenlabs-direct/eleven_v4_turbo", "a1KZUXKFVFDOb33I1uqr"),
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
    # Eleven v4 Turbo lists 90+ languages (elevenlabs.io/docs/overview/models, read 2026-12-25).
    ELEVEN_MODEL: {"en": "en", "ar": "ar", "es": "es", "fr": "fr", "tr": "tr", "ur": "ur", "hi": "hi", "fa": "fa", "so": "so"},
}


def language_code(model: str | None, language: str) -> str | None:
    """The code this voice model is told for a language, or None when the model does not list it."""
    return SPEAKS.get((model or "").strip().lower(), {}).get(language)


def speaks(model: str | None, language: str) -> bool:
    """True when this voice model is listed as speaking this language."""
    return language_code(model, language) is not None
