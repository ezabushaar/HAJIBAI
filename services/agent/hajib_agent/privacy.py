"""Remove card numbers and US Social Security numbers from saved transcripts.

Callers sometimes read a card number to the receptionist even though it never asks for one.
Those digits must not sit in the call record. Phone numbers are left alone: they are needed.
"""

from __future__ import annotations

import re

# A run of digits that may be broken by spaces or dashes, as speech-to-text writes them.
_DIGIT_RUN = re.compile(r"(?<!\d)(?:\d[ \-]?){12,18}\d(?!\d)")
_SSN = re.compile(r"(?<!\d)\d{3}[- ]\d{2}[- ]\d{4}(?!\d)")


def _luhn(digits: str) -> bool:
    total = 0
    for i, ch in enumerate(reversed(digits)):
        n = int(ch)
        if i % 2:
            n = n * 2 - 9 if n > 4 else n * 2
        total += n
    return total % 10 == 0


def _is_card(digits: str) -> bool:
    if len(digits) == 16:
        return digits[0] in "2456" and _luhn(digits)
    if len(digits) == 15:
        return digits[:2] in ("34", "37") and _luhn(digits)
    return False


def redact(text: str) -> str:
    """The text with card numbers and SSNs replaced by a short label."""

    def card(m: re.Match) -> str:
        digits = re.sub(r"\D", "", m.group(0))
        return f"[card ending {digits[-4:]}]" if _is_card(digits) else m.group(0)

    return _SSN.sub("[SSN removed]", _DIGIT_RUN.sub(card, text or ""))
