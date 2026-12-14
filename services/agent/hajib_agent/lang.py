"""Which language a piece of text is in, so the voice can be told before it speaks.

A voice reads text by the rules of one language. Told nothing, it may read Arabic by English
rules. The receptionist speaks English and Arabic, which use different alphabets, so the alphabet
of the words about to be spoken is a dependable answer. Nothing here calls a service.
"""
from __future__ import annotations

import logging
from collections.abc import AsyncIterable, AsyncIterator, Callable

logger = logging.getLogger("hajib.lang")

SPOKEN = ("en", "ar")

# Enough letters to decide on: the first two or three words of a reply.
DECIDE_AFTER_LETTERS = 12
# An Arabic sentence often carries an English name ("Brothers Wholesale"), so it can hold more
# Latin letters than Arabic ones and still be Arabic. English sentences rarely carry Arabic words.
# So Arabic wins once it is a real share of the letters, not only when it is most of them. The
# two mistakes are not equal either: Arabic read by English rules is lost on the caller, while an
# English name read by an Arabic voice is still understood.
ARABIC_SHARE = 0.2
# A reply that opens with a long run of digits or symbols is not held back for ever.
GIVE_UP_AFTER_CHARS = 80

_ARABIC_BLOCKS = ((0x0600, 0x06FF), (0x0750, 0x077F), (0x08A0, 0x08FF), (0xFB50, 0xFDFF), (0xFE70, 0xFEFF))


def _is_arabic(ch: str) -> bool:
    code = ord(ch)
    return any(low <= code <= high for low, high in _ARABIC_BLOCKS)


def _is_latin(ch: str) -> bool:
    return "a" <= ch.lower() <= "z" or 0x00C0 <= ord(ch) <= 0x024F


def count_letters(text: str) -> tuple[int, int]:
    """How many Arabic letters and how many Latin letters. Digits, marks and symbols do not count."""
    arabic = latin = 0
    for ch in text:
        if not ch.isalpha():
            continue
        if _is_arabic(ch):
            arabic += 1
        elif _is_latin(ch):
            latin += 1
    return arabic, latin


def text_language(text: str) -> str | None:
    """"ar" when a real share of the letters are Arabic, otherwise "en". None when there are no letters."""
    arabic, latin = count_letters(text)
    if arabic == 0 and latin == 0:
        return None
    return "ar" if arabic >= ARABIC_SHARE * (arabic + latin) else "en"


def _tell(tell: Callable[[str], None], language: str | None) -> None:
    if language is None:
        return
    try:
        tell(language)
    except Exception:
        # The caller must still hear the reply, in whatever language the voice was last set to.
        logger.exception("could not set the voice language")


async def announce_language(text: AsyncIterable[str], tell: Callable[[str], None]) -> AsyncIterator[str]:
    """Pass the text on unchanged, piece by piece. Before the first piece goes on, call tell(language).

    The opening pieces are held only until there are enough letters to decide, which is a word or
    two. Text with no letters at all goes through without a call.
    """
    held: list[str] = []
    seen = ""
    decided = False
    async for piece in text:
        if decided:
            yield piece
            continue
        held.append(piece)
        seen += str(piece)
        arabic, latin = count_letters(seen)
        if arabic + latin < DECIDE_AFTER_LETTERS and len(seen) < GIVE_UP_AFTER_CHARS:
            continue
        decided = True
        _tell(tell, text_language(seen))
        for kept in held:
            yield kept
        held = []
    if not decided:
        _tell(tell, text_language(seen))
        for kept in held:
            yield kept


def reply_language_note(caller_text: str) -> str | None:
    """A one-line reminder for the model, from the caller's last words: reply in Arabic when they
    spoke Arabic, in English when they spoke English. None when there are no letters to judge."""
    lang = text_language(caller_text)
    if lang == "ar":
        return "The caller just spoke Arabic. Reply in Arabic only, in their kind of Arabic, even if a tool result is in English."
    if lang == "en":
        return "The caller just spoke English. Reply in English."
    return None
