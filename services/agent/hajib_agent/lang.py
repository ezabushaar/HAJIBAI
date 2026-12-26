"""Which language a piece of text is in, so the voice can be told before it speaks.

A voice reads text by the rules of one language. Told nothing, it may read Arabic by English
rules. The receptionist speaks English and Arabic, which use different alphabets, so the alphabet
of the words about to be spoken is a dependable answer. Nothing here calls a service.
"""
from __future__ import annotations

import logging
from collections.abc import AsyncIterable, AsyncIterator, Callable

logger = logging.getLogger("hajib.lang")

SPOKEN = ("en", "ar", "es", "fr", "tr", "ur", "hi", "fa", "so")

# What each language is called in the instructions the model reads.
NAMES = {
    "en": "English", "ar": "Arabic", "es": "Spanish", "fr": "French", "tr": "Turkish", "ur": "Urdu",
    "hi": "Hindi", "fa": "Persian", "so": "Somali",
}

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

# Persian writes its own yeh and kaf (ی ک) and four letters Arabic has no use for (پ چ ژ گ).
# Gulf Arabic sometimes borrows چ or گ, so it takes two of these to call a sentence Persian.
_PERSIAN_MARKS = set("یکپچژگ")
# Hindi is written in Devanagari letters.

# Spanish, French and Turkish share the Latin alphabet with English, so they are told apart by
# their everyday words. One point per word, one more for a letter only that language uses.
_WORDS = {
    "en": set("the you your is are and to for of can i what how hello thank thanks please yes my we this that it have do call help today would like still there again sorry".split()),
    "es": set("hola gracias por favor qué que cómo como usted puedo ayudar ayudarle sí para con los las una está estoy buenos buenas días tardes noches quiero necesito tengo llamar sigue ahí llamada esta perdón escuché repetir momento comunico espere esperar sonando nombre número mezquita hablar español el la es en de".split()),
    "fr": set("bonjour bonsoir merci comment je vous est le les des et pour une oui avec pas nous suis puis aider voudrais appeler nom numéro mosquée parler français au du c'est s'il plaît de la en nous temps cet appel limite veuillez patienter essaie vous maintenant ligne toujours ça sonne pardon entendu répéter êtes là transcrit écouté relation".split()),
    "so": set("waan waxaan maxaa haa maya mahadsanid fadlan iska warran salaan waa iyo ku ka aan ahay kaa caawin karaa masaajidka magaca lambarka doonayaa hadal soomaali nabad galyo see sidee halkan weli joogtaa ma xumahay maqlin wicitaankan wicitaanka la qorayaa sug isku dayayaa dhacayaa sugitaanka kugu xirayaa daqiiqad xiran tahay".split()),
    "tr": set("merhaba selam teşekkür teşekkürler lütfen nasıl bir ve bu için mi mı ne evet hayır var yok size sana yardımcı olabilirim olabilir istiyorum cami adım numara konuşmak türkçe ben siz iyi günler akşamlar kusura bakmayın duyamadım tekrar misiniz hâlâ orada görüşme şimdi bağlandınız bağlıyorum bekleyin çalıyor".split()),
}
_ONLY_LETTERS = {"es": set("ñ¿¡"), "fr": set("œàèùâêîûëïÿ"), "tr": set("şğıİ")}
_LATIN_OTHERS = ("es", "fr", "tr", "so")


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
    """English, Spanish, French, Turkish or Somali, for text in the Latin alphabet.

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
    if hint in _LATIN_OTHERS and score[hint] == score[best]:
        best = hint  # a tie goes to the language the caller is speaking
    if score[best] >= 2 and score[best] > score["en"]:
        return best
    if hint in _LATIN_OTHERS and score["en"] < 2:
        return hint
    return "en"


def text_language(text: str, hint: str | None = None) -> str | None:
    """The language of a piece of text: "en", "ar", "es", "fr", "tr", "ur", "hi", "fa" or "so". None with no letters.

    Arabic letters make it Arabic once they are a real share of the letters, Urdu when Urdu's own
    letters are among them, Persian when two of Persian's are. Devanagari letters make it Hindi. Latin text is told
    apart by its words. hint is the language the caller speaks, used when Latin words are unclear.
    """
    arabic, latin = count_letters(text)
    devanagari = sum(1 for ch in text if ch.isalpha() and _is_devanagari(ch))
    total = arabic + latin + devanagari
    if total == 0:
        return None
    if devanagari >= ARABIC_SHARE * total:
        return "hi"
    if arabic >= ARABIC_SHARE * total:
        if any(ch in _URDU_ONLY for ch in text):
            return "ur"
        if sum(1 for ch in text if ch in _PERSIAN_MARKS) >= 2:
            return "fa"
        # A short line with none of the telling letters stays in the caller's language.
        return hint if hint in ("fa", "ur") else "ar"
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
    "ur": "The caller just spoke Urdu. Reply in Urdu only, in Urdu letters, even if a tool result is in English.",
    "hi": "The caller just spoke Hindi. Reply in Hindi only, in Hindi (Devanagari) letters, even if a tool result is in English.",
    "fa": "The caller just spoke Persian. Reply in Persian (Farsi) only, in Persian letters, even if a tool result is in English.",
    "so": "The caller just spoke Somali. Reply in Somali only, even if a tool result is in English.",
}


# Names callers use for each language, in English and in the languages offered, so a request such
# as "do you speak Turkish?" asked in Persian is still heard as a request for Turkish.
_LANGUAGE_WORDS: dict[str, tuple[str, ...]] = {
    "en": ("english", "inglés", "ingles", "anglais", "ingilizce", "انگلیسی", "الإنجليزية", "انجليزي", "انگریزی", "अंग्रेज़ी", "ingiriis"),
    "ar": ("arabic", "árabe", "arabe", "arapça", "عربی", "العربية", "عربي", "अरबी", "carabi"),
    "es": ("spanish", "español", "espanol", "espagnol", "ispanyolca", "اسپانیایی", "الإسبانية", "ہسپانوی", "स्पेनिश", "isbaanish"),
    "fr": ("french", "francés", "frances", "français", "francais", "fransızca", "فرانسوی", "الفرنسية", "فرانسیسی", "फ्रेंच", "faransiis"),
    "tr": ("turkish", "turco", "turc", "türkçe", "turkce", "ترکی", "التركية", "تركي", "ترکی", "तुर्की", "turki"),
    "ur": ("urdu", "اردو", "الأردية", "उर्दू"),
    "hi": ("hindi", "हिंदी", "हिन्दी", "هندی", "الهندية", "ہندی"),
    "fa": ("persian", "farsi", "persa", "persan", "farsça", "فارسی", "الفارسية", "فارسي", "फ़ारसी", "faarsi"),
    "so": ("somali", "somalí", "somalien", "somalice", "سومالیایی", "الصومالية", "صومالی", "सोमाली", "soomaali", "af-soomaali"),
}


def asked_for_language(caller_text: str, supported: tuple[str, ...] | list[str] | None = None) -> str | None:
    """The offered language the caller named, if they named exactly one ("do you speak Turkish?")."""
    text = caller_text.lower()
    named = [code for code, words in _LANGUAGE_WORDS.items() if any(w in text for w in words)]
    if supported is not None:
        named = [code for code in named if code in supported]
    return named[0] if len(named) == 1 else None


def reply_language_note(caller_text: str, supported: tuple[str, ...] | list[str] | None = None, hint: str | None = None) -> str | None:
    """A one-line reminder for the model, from the caller's last words: reply in the language they
    spoke. When the line does not offer that language, reply in English and offer a message.
    None when there are no letters to judge."""
    wanted = asked_for_language(caller_text, supported)
    lang = text_language(caller_text, hint)
    if wanted and wanted != lang:
        return (
            f"The caller named {NAMES[wanted]}. If they are asking whether you speak it or asking you to switch, "
            f"say yes in {NAMES[wanted]} and carry on in {NAMES[wanted]} from now on."
        )
    if lang is None:
        return None
    if supported is not None and lang == "hi" and "hi" not in supported and "ur" in supported:
        lang = "ur"  # spoken Hindi and Urdu are nearly the same: a Hindi speaker understands Urdu
    if supported is not None and lang not in supported and lang != "en":
        return (
            f"The caller seems to speak {NAMES.get(lang, lang)}, which this line does not offer. "
            "Reply in English, in short simple words, and offer to take a message."
        )
    note = _NOTES.get(lang)
    return f"{note} If they ask you to speak another language you offer, switch to it." if note else None
