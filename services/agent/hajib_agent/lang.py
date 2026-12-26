"""Which language a piece of text is in, so the voice can be told before it speaks.

A voice reads text by the rules of one language. Told nothing, it may read Arabic by English
rules. The receptionist speaks English and Arabic, which use different alphabets, so the alphabet
of the words about to be spoken is a dependable answer. Nothing here calls a service.
"""
from __future__ import annotations

import logging
from collections.abc import AsyncIterable, AsyncIterator, Callable

logger = logging.getLogger("hajib.lang")

SPOKEN = ("en", "ar", "es", "fr", "tr", "ur")

# What each language is called in the instructions the model reads.
NAMES = {"en": "English", "ar": "Arabic", "es": "Spanish", "fr": "French", "tr": "Turkish", "ur": "Urdu"}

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
_DEVANAGARI = (0x0900, 0x097F)
# Letters Urdu writes and Arabic does not: tteh, ddal, rreh, noon ghunna, bari yeh, do-chashmi heh, gol heh.
_URDU_ONLY = set("ٹڈڑںےۓھہ")

# Urdu is spoken here through the voice's Hindi: spoken Urdu and Hindi are nearly the same, and
# the voices list Hindi, not Urdu. So the receptionist writes its Urdu in Hindi (Devanagari)
# letters, and Devanagari text counts as Urdu.

# Spanish, French and Turkish share the Latin alphabet with English, so they are told apart by
# their everyday words. One point per word, one more for a letter only that language uses.
_WORDS = {
    "en": set("the you your is are and to for of can i what how hello thank thanks please yes my we this that it have do call help today would like".split()),
    "es": set("hola gracias por favor qué que cómo como usted puedo ayudar ayudarle sí para con los las una está estoy buenos buenas días tardes noches quiero necesito tengo llamar nombre número mezquita hablar español el la es en de".split()),
    "fr": set("bonjour bonsoir merci comment je vous est le les des et pour une oui avec pas nous suis puis aider voudrais appeler nom numéro mosquée parler français au du c'est s'il plaît".split()),
    "tr": set("merhaba selam teşekkür teşekkürler lütfen nasıl bir ve bu için mi mı ne evet hayır var yok size sana yardımcı olabilirim olabilir istiyorum cami adım numara konuşmak türkçe ben siz iyi günler akşamlar".split()),
}
_ONLY_LETTERS = {"es": set("ñ¿¡"), "fr": set("œàèùâêîûëïÿ"), "tr": set("şğıİ")}
_LATIN_OTHERS = ("es", "fr", "tr")


def _is_arabic(ch: str) -> bool:
    code = ord(ch)
    return any(low <= code <= high for low, high in _ARABIC_BLOCKS)


def _is_devanagari(ch: str) -> bool:
    return _DEVANAGARI[0] <= ord(ch) <= _DEVANAGARI[1]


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


def _letters_seen(text: str) -> int:
    arabic, latin = count_letters(text)
    return arabic + latin + sum(1 for ch in text if ch.isalpha() and _is_devanagari(ch))


def latin_language(text: str, hint: str | None = None) -> str:
    """English, Spanish, French or Turkish, for text in the Latin alphabet.

    Another language wins only on real evidence: two points and more than English. When the words
    say nothing either way, the language the caller is speaking (hint) is kept, else English.
    """
    words = ["".join(c for c in w if c.isalpha() or c == "'") for w in text.lower().replace("’", "'").split()]
    words = [w for w in words if w]
    score = {lang: sum(1 for w in words if w in vocab) for lang, vocab in _WORDS.items()}
    for lang, letters in _ONLY_LETTERS.items():
        if any(ch in letters for ch in text):
            score[lang] += 1
    best = max(_LATIN_OTHERS, key=lambda lang: score[lang])
    if score[best] >= 2 and score[best] > score["en"]:
        return best
    if hint in _LATIN_OTHERS and score["en"] < 2:
        return hint
    return "en"


def text_language(text: str, hint: str | None = None) -> str | None:
    """The language of a piece of text: "en", "ar", "es", "fr", "tr" or "ur". None with no letters.

    Arabic letters make it Arabic once they are a real share of the letters, or Urdu when Urdu's
    own letters are among them. Devanagari letters make it Urdu (see above). Latin text is told
    apart by its words. hint is the language the caller speaks, used when Latin words are unclear.
    """
    arabic, latin = count_letters(text)
    devanagari = sum(1 for ch in text if ch.isalpha() and _is_devanagari(ch))
    total = arabic + latin + devanagari
    if total == 0:
        return None
    if devanagari >= ARABIC_SHARE * total:
        return "ur"
    if arabic >= ARABIC_SHARE * total:
        return "ur" if any(ch in _URDU_ONLY for ch in text) else "ar"
    return latin_language(text, hint)


def _tell(tell: Callable[[str], None], language: str | None) -> None:
    if language is None:
        return
    try:
        tell(language)
    except Exception:
        # The caller must still hear the reply, in whatever language the voice was last set to.
        logger.exception("could not set the voice language")


async def announce_language(
    text: AsyncIterable[str], tell: Callable[[str], None], hint: Callable[[], str | None] | None = None
) -> AsyncIterator[str]:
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
        if _letters_seen(seen) < DECIDE_AFTER_LETTERS and len(seen) < GIVE_UP_AFTER_CHARS:
            continue
        decided = True
        _tell(tell, text_language(seen, _hint(hint)))
        for kept in held:
            yield kept
        held = []
    if not decided:
        _tell(tell, text_language(seen, _hint(hint)))
        for kept in held:
            yield kept


def _hint(hint: Callable[[], str | None] | None) -> str | None:
    try:
        return hint() if hint else None
    except Exception:
        return None


_NOTES = {
    "en": "The caller just spoke English. Reply in English.",
    "ar": "The caller just spoke Arabic. Reply in Arabic only, in their kind of Arabic, even if a tool result is in English.",
    "es": "The caller just spoke Spanish. Reply in Spanish only, even if a tool result is in English.",
    "fr": "The caller just spoke French. Reply in French only, even if a tool result is in English.",
    "tr": "The caller just spoke Turkish. Reply in Turkish only, even if a tool result is in English.",
    "ur": (
        "The caller just spoke Urdu (or Hindi). Reply in simple spoken Urdu only, written in Hindi (Devanagari) "
        "letters, never in Urdu or Latin letters, so the voice can say it. Even if a tool result is in English."
    ),
}


def reply_language_note(caller_text: str, supported: tuple[str, ...] | list[str] | None = None, hint: str | None = None) -> str | None:
    """A one-line reminder for the model, from the caller's last words: reply in the language they
    spoke. When the line does not offer that language, reply in English and offer a message.
    None when there are no letters to judge."""
    lang = text_language(caller_text, hint)
    if lang is None:
        return None
    if supported is not None and lang not in supported and lang != "en":
        return (
            f"The caller seems to speak {NAMES.get(lang, lang)}, which this line does not offer. "
            "Reply in English, in short simple words, and offer to take a message."
        )
    return _NOTES.get(lang)
