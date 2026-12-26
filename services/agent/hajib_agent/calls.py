"""Call rules that need no live call: which greeting to say, the goodbye, the transcript.

Kept apart from the LiveKit adapter so every rule here is tested without a phone.
"""
from __future__ import annotations

from .privacy import redact

from dataclasses import dataclass, field
from datetime import datetime
from zoneinfo import ZoneInfo

from .hours import evaluate_hours
from .models import HoursWindow, ReceptionistConfig, ScheduleException

from .speech import PHRASES, phrase

DEFAULT_GOODBYE = phrase("goodbye", "en")
SILENCE_PROMPT = phrase("silence", "en")
WRAP_UP = phrase("wrap_up", "en")
MAX_TRANSCRIPT_TURNS = 200
MAX_TURN_CHARS = 2000


def choose_greeting(
    config: ReceptionistConfig,
    windows: list[HoursWindow],
    exceptions: list[ScheduleException],
    now_utc: datetime,
) -> str:
    """The greeting for this moment.

    A greeting written for today's date wins. Otherwise, while every schedule is closed, the
    after-hours greeting is used if the owner wrote one. Otherwise the usual greeting.
    """
    today = now_utc.astimezone(ZoneInfo(config.timezone)).date()
    for ex in exceptions:
        if ex.on == today and ex.greeting.strip():
            return ex.greeting.strip()
    after = config.after_hours_greeting.strip()
    if after and windows:
        labels = {w.label for w in windows}
        if not any(evaluate_hours(label, windows, exceptions, now_utc, config.timezone).is_open for label in labels):
            return after
    return config.greeting


def goodbye_for(config: ReceptionistConfig, language: str | None = None) -> str:
    """The owner's own goodbye if they wrote one. Otherwise a plain goodbye in the caller's language."""
    if language and language not in ("en", "ar") and language in PHRASES["goodbye"]:
        # A caller speaking Spanish, French, Turkish or Urdu is not sent off in English.
        return phrase("goodbye", language)
    return config.goodbye.strip() or (phrase("goodbye", language) if language else DEFAULT_GOODBYE)


@dataclass
class Transcript:
    """The words said on a call, in order. Kept only when the owner turned transcripts on."""

    turns: list[dict] = field(default_factory=list)

    def add(self, role: str, text: str) -> None:
        text = redact(" ".join((text or "").split()))
        if role not in ("user", "assistant") or not text or len(self.turns) >= MAX_TRANSCRIPT_TURNS:
            return
        self.turns.append({"role": "caller" if role == "user" else "receptionist", "text": text[:MAX_TURN_CHARS]})

    def caller_spoke(self) -> bool:
        return any(t["role"] == "caller" for t in self.turns)

    def as_text(self) -> str:
        return "\n".join(f"{'Caller' if t['role'] == 'caller' else 'Receptionist'}: {t['text']}" for t in self.turns)


SUMMARY_INSTRUCTIONS = (
    "Summarize this phone call for the business owner in at most three short sentences: who called "
    "if they said, what they wanted, and what was promised or still needs doing. Plain English. "
    "Only what was said. No greeting, no headings."
)
