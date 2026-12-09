"""Rules that watch a call as it goes: a receptionist stuck repeating itself, how the caller
sounds, and numbers that keep calling and hanging up. Pure, so every rule is tested without a phone.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from .search import normalize

# --- Loop detection -------------------------------------------------------------------------------

# The same reply this many times means the call is going nowhere.
LOOP_REPEATS = 3
# How alike two replies must be to count as the same reply (share of words in common).
LOOP_SIMILARITY = 0.8
_LOOP_WINDOW = 6

_TOKEN = re.compile(r"[^\W_]+", re.UNICODE)


def _tokens(text: str) -> frozenset[str]:
    return frozenset(_TOKEN.findall(normalize(text or "")))


def similarity(a: str, b: str) -> float:
    """Share of words two replies have in common, 0 to 1."""
    left, right = _tokens(a), _tokens(b)
    if not left or not right:
        return 0.0
    return len(left & right) / len(left | right)


@dataclass
class LoopGuard:
    """Feed it each reply the receptionist says. It reports when the same reply keeps coming back."""

    replies: list[str] = field(default_factory=list)

    def add(self, reply: str) -> bool:
        """True when this reply makes LOOP_REPEATS near-identical replies among the recent ones."""
        reply = " ".join((reply or "").split())
        if not reply:
            return False
        recent = self.replies[-(_LOOP_WINDOW - 1) :]
        same = 1 + sum(1 for earlier in recent if similarity(reply, earlier) >= LOOP_SIMILARITY)
        self.replies.append(reply)
        return same >= LOOP_REPEATS


# --- How the caller sounds ------------------------------------------------------------------------

MOODS = ("calm", "upset", "urgent")

_URGENT = (
    "emergency", "urgent", "urgently", "asap", "right away", "immediately", "as soon as possible",
    "leaking", "leak", "flooding", "flooded", "burst", "no heat", "no power",
    "عاجل", "ضروري", "طارئ", "طوارئ", "بسرعه", "حالا", "فورا",
)
_UPSET = (
    "angry", "upset", "furious", "frustrated", "frustrating", "ridiculous", "unacceptable", "terrible", "horrible",
    "worst", "complaint", "complain", "disappointed", "nobody called", "no one called", "never called", "third time",
    "rude", "scam",
    "زعلان", "غاضب", "معصب", "سيء", "سيئ", "شكوى", "مو معقول", "غير مقبول", "محد رد", "ما حد رد",
)


def _has(text: str, phrases: tuple[str, ...]) -> bool:
    padded = f" {text} "
    for phrase in phrases:
        target = normalize(phrase)
        if target.isascii():
            if re.search(rf"(?<![a-z]){re.escape(target)}(?![a-z])", text):
                return True
        elif target in padded:
            return True
    return False


def caller_mood(caller_lines: list[str]) -> str:
    """calm, upset or urgent, from the caller's own words only. Urgent wins over upset.

    A word list, not a judgement of the person: it only marks calls for the owner to look at first.
    """
    text = " ".join(normalize(" ".join(line.split())) for line in caller_lines if line)
    if not text:
        return "calm"
    if _has(text, _URGENT):
        return "urgent"
    if _has(text, _UPSET):
        return "upset"
    return "calm"


def mood_tags(mood: str) -> list[str]:
    """The call tags a mood adds. Calm adds none."""
    return {"urgent": ["urgent"], "upset": ["complaint"]}.get(mood, [])


# --- Repeated short calls -------------------------------------------------------------------------

SPAM_WINDOW = timedelta(hours=24)
SPAM_MIN_CALLS = 4
SPAM_MAX_SECONDS = 15


def looks_like_spam(earlier_calls: list[tuple[datetime, int | None]], now: datetime) -> bool:
    """True when the same number called at least SPAM_MIN_CALLS times in the last day and every one
    of those calls was shorter than SPAM_MAX_SECONDS.

    earlier_calls holds (started_at, duration_seconds) for this number's earlier calls. A call with
    no length yet is left out. One real conversation in the window means it is not spam.
    """
    recent = [(at, seconds) for at, seconds in earlier_calls if seconds is not None and now - at <= SPAM_WINDOW]
    if len(recent) < SPAM_MIN_CALLS:
        return False
    return all(seconds < SPAM_MAX_SECONDS for _, seconds in recent)


# --- Time to first word ---------------------------------------------------------------------------


@dataclass
class ReplyTimer:
    """How long the caller waits for a reply: from the moment they stop talking to the first word back.

    Times are in seconds, both from the same clock (the SDK's event times are Unix seconds).
    """

    waits_ms: list[int] = field(default_factory=list)
    _since: float | None = None

    def caller_stopped(self, at: float) -> None:
        self._since = at

    def receptionist_started(self, at: float) -> None:
        if self._since is None:
            return
        wait = at - self._since
        self._since = None
        if 0 <= wait <= 60:
            self.waits_ms.append(int(round(wait * 1000)))

    def median_ms(self) -> int | None:
        if not self.waits_ms:
            return None
        ordered = sorted(self.waits_ms)
        middle = len(ordered) // 2
        if len(ordered) % 2:
            return ordered[middle]
        return (ordered[middle - 1] + ordered[middle]) // 2
