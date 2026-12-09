"""What one test call produced, and the automatic pass or fail checks run on it.

Every time is in seconds from the moment the test caller joined the room. The checks are a quick
guide only: the recording is kept for a person to listen to, and that is the real test.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from hajib_agent.lang import text_language
from hajib_agent.speech import ascii_digits

from .scenarios import Check, Scenario

# The start of the neutral message callers hear when no organization answers (tenant.py).
FALLBACK_MARK = "can't take your call right now"


@dataclass
class CallerLine:
    text: str
    started: float
    ended: float
    interrupt: bool = False


@dataclass
class Heard:
    t: float
    text: str


@dataclass
class CallRecord:
    scenario_id: str
    agent_joined: float | None = None
    ended: float | None = None  # the receptionist left or the room closed
    caller_lines: list[CallerLine] = field(default_factory=list)
    agent_speech: list[tuple[float, float]] = field(default_factory=list)  # spans with sound
    agent_text: list[Heard] = field(default_factory=list)  # the receptionist's words
    caller_heard: list[Heard] = field(default_factory=list)  # what its speech-to-text heard
    states: list[tuple[float, str]] = field(default_factory=list)  # lk.agent.state changes
    error: str | None = None


@dataclass(frozen=True)
class CheckResult:
    name: str
    passed: bool
    detail: str


# --- Spoken digits -------------------------------------------------------------------------------

_WORD_DIGITS = {
    "zero": "0", "oh": "0", "one": "1", "two": "2", "three": "3", "four": "4",
    "five": "5", "six": "6", "seven": "7", "eight": "8", "nine": "9",
    "صفر": "0", "واحد": "1", "اثنين": "2", "اثنان": "2", "إثنين": "2", "ثنين": "2",
    "ثلاثة": "3", "ثلاثه": "3", "ثلاث": "3", "أربعة": "4", "اربعة": "4", "أربعه": "4", "اربعه": "4",
    "خمسة": "5", "خمسه": "5", "ستة": "6", "سته": "6", "سبعة": "7", "سبعه": "7",
    "ثمانية": "8", "ثمانيه": "8", "ثماني": "8", "تسعة": "9", "تسعه": "9",
}


def spoken_digits(text: str) -> str:
    """The digits in a piece of speech, in order, whether written as digits or as words.

    "three one seven, 555" -> "317555". Arabic digit words and Arabic-Indic digits count too, and
    a joined "و" ("and") in front of an Arabic word is ignored.
    """
    out: list[str] = []
    for token in re.split(r"[\s,.،؛;:!?()\-]+", ascii_digits(text or "").lower()):
        if not token:
            continue
        if token.isdigit():
            out.append(token)
        elif token in _WORD_DIGITS:
            out.append(_WORD_DIGITS[token])
        elif token.startswith("و") and token[1:] in _WORD_DIGITS:
            out.append(_WORD_DIGITS[token[1:]])
    return "".join(out)


# --- Finding things in the record ----------------------------------------------------------------


def _turn_start(record: CallRecord, turn: int | None) -> float:
    if turn is None:
        return record.agent_joined or 0.0
    return record.caller_lines[turn].ended


def _turn_window(record: CallRecord, turn: int | None) -> tuple[float, float]:
    """From the start of a caller line (or the call) to the start of the next caller line."""
    start = 0.0 if turn is None else record.caller_lines[turn].started
    nxt = 0 if turn is None else turn + 1
    end = record.caller_lines[nxt].started if nxt < len(record.caller_lines) else float("inf")
    return start, end


def words_after(record: CallRecord, turn: int | None) -> str:
    """Everything the receptionist said in answer to one caller line (or before the first one)."""
    start, end = _turn_window(record, turn)
    return " ".join(h.text for h in record.agent_text if start <= h.t < end).strip()


def first_sound_after(record: CallRecord, t: float) -> float | None:
    for start, _ in sorted(record.agent_speech):
        if start >= t:
            return start
    return None


def reply_latency(record: CallRecord, turn: int | None) -> float | None:
    """Seconds from the end of a caller line (or from the receptionist joining) to its first sound."""
    if turn is not None and turn >= len(record.caller_lines):
        return None
    t = _turn_start(record, turn)
    start = first_sound_after(record, t)
    return None if start is None else round(start - t, 2)


def greeting_end(record: CallRecord) -> float | None:
    spans = sorted(record.agent_speech)
    return spans[0][1] if spans else None


# --- The checks ----------------------------------------------------------------------------------


def _missing_line(check: Check, record: CallRecord) -> CheckResult | None:
    if check.turn is not None and check.turn >= len(record.caller_lines):
        return CheckResult(check.name, False, "the call ended before this line was said")
    return None


def run_check(check: Check, record: CallRecord) -> CheckResult:
    missing = _missing_line(check, record)
    if missing:
        return missing
    kind, value = check.kind, check.value

    if kind == "reply_within":
        latency = reply_latency(record, check.turn)
        if latency is None:
            return CheckResult(check.name, False, "no reply was heard")
        return CheckResult(check.name, latency <= float(value), f"{latency:.2f} s (limit {float(value):.1f} s)")

    if kind == "language":
        words = words_after(record, check.turn)
        if not words:
            return CheckResult(check.name, False, "no words from the receptionist")
        got = text_language(words)
        return CheckResult(check.name, got == value, f"heard {got}, wanted {value}")

    if kind == "says_any":
        words = words_after(record, check.turn).lower()
        found = [w for w in value if w.lower() in words]
        detail = f"found {found[0]!r}" if found else f"none of {list(value)}"
        return CheckResult(check.name, bool(found), detail)

    if kind == "reads_back":
        start = 0.0 if check.turn is None else record.caller_lines[check.turn].started
        later = [h.text for h in record.agent_text if h.t >= start]
        ok = any(value in spoken_digits(t) for t in later) or value in spoken_digits(" ".join(later))
        return CheckResult(check.name, ok, f"wanted {value}" + ("" if ok else ", not read back in full"))

    if kind == "stops_within":
        cut_in = record.caller_lines[check.turn].started
        for start, end in record.agent_speech:
            if start <= cut_in < end:
                took = round(end - cut_in, 2)
                return CheckResult(check.name, took <= float(value), f"{took:.2f} s (limit {float(value):.1f} s)")
        return CheckResult(check.name, False, "the receptionist was not talking when the caller cut in")

    if kind == "silence_prompt":
        low, high = value
        end = greeting_end(record)
        nxt = None if end is None else first_sound_after(record, end + 0.01)
        if nxt is None:
            return CheckResult(check.name, False, "nothing was said after the greeting")
        gap = round(nxt - end, 2)
        return CheckResult(check.name, low <= gap <= high, f"{gap:.1f} s after the greeting (wanted {low:.0f} to {high:.0f} s)")

    if kind == "ends_within":
        end = greeting_end(record)
        if end is None or record.ended is None:
            return CheckResult(check.name, False, "the call did not end by itself")
        took = round(record.ended - end, 2)
        return CheckResult(check.name, took <= float(value), f"ended {took:.1f} s after the greeting (limit {float(value):.0f} s)")

    raise ValueError(f"unknown check {kind}")


def answered(record: CallRecord) -> CheckResult:
    """The organization answered, not the neutral "we can't take your call" message."""
    words = " ".join(h.text for h in record.agent_text)
    if not words:
        return CheckResult("answered", False, "no words from the receptionist at all")
    if FALLBACK_MARK in words.lower().replace("’", "'"):
        return CheckResult("answered", False, "heard the neutral fallback: no organization is set up for this test call")
    return CheckResult("answered", True, "an organization answered")


def evaluate(scenario: Scenario, record: CallRecord) -> list[CheckResult]:
    """All checks for one call. A call that broke part way also fails "call ran", with the reason."""
    results = [answered(record), *(run_check(c, record) for c in scenario.checks)]
    if record.error:
        results.insert(0, CheckResult("call ran", False, record.error))
    return results
