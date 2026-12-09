"""How the receptionist behaves on a phone line. Plain Python: nothing here imports LiveKit.

Turn-taking settings for AgentSession, numbers read back digit by digit in English or Arabic, and
the short lines said when the caller was not heard. Every LiveKit option name used below was
checked against livekit-agents 1.9.1 as installed (livekit/agents/voice/turn.py and
voice/agent_session.py). See docs/agent-quality.md for the reasons and the sources.
"""
from __future__ import annotations

import re

# --- Turn-taking ---------------------------------------------------------------------------------
#
# livekit-agents 1.9.1 already gives every AgentSession, when nothing is passed: the bundled silero
# VAD, the LiveKit turn detector (inference.TurnDetector, which lists Arabic and English), adaptive
# interruption handling on LiveKit Cloud, and preemptive replies. Those defaults are kept on purpose,
# and turn_detection is deliberately not passed: passing it marks it as "explicit" in the session,
# which changes how the SDK falls back. What is written here pins the values a phone call depends
# on, so an SDK upgrade that moves a default cannot quietly change how the receptionist takes turns.
PHONE_TURN_HANDLING: dict = {
    "endpointing": {
        # Wait at least half a second of silence before answering, and at most three. Callers
        # reading out a phone number pause between groups of digits; the turn detector holds the
        # turn open in those pauses, up to max_delay.
        "mode": "fixed",
        "min_delay": 0.5,
        "max_delay": 3.0,
    },
    "interruption": {
        "enabled": True,
        # Half a second of caller speech counts as a real interruption. Shorter sounds (a cough,
        # "mm", line noise) do not cut the receptionist off.
        "min_duration": 0.5,
        # If the caller made a noise and then said nothing for two seconds, it was not a real
        # interruption: carry on with what was being said instead of leaving dead air.
        "false_interruption_timeout": 2.0,
        "resume_false_interruption": True,
        # The goodbye is said uninterruptibly; caller audio heard over it is thrown away, not
        # answered after the line is closed.
        "discard_audio_if_uninterruptible": True,
    },
    "preemptive_generation": {
        # Start thinking about the reply while the caller finishes, so answers come sooner. Speech
        # is only produced once the turn is really over.
        "enabled": True,
        "preemptive_tts": False,
    },
}

# The caller spoke (the VAD heard speech) but no words came back from speech-to-text within this
# many seconds: ask them to say it again instead of sitting in silence.
TRANSCRIPTION_TIMEOUT = 3.0
# A repair is only asked for after real speech. A cough or a bump on the line is shorter than this.
MIN_UNHEARD_SPEECH = 0.6


def stt_keyterms(organization_name: str, extra: tuple[str, ...] | list[str] = ()) -> list[str]:
    """Words the speech-to-text should expect: the organization's own name, and a few others.

    Names are what speech-to-text most often gets wrong, and a caller saying the business name is
    a common way a call starts. Empty and duplicate entries are dropped; the list is kept short.
    """
    terms: list[str] = []
    for raw in (organization_name, *extra):
        term = " ".join((raw or "").split())
        if term and len(term) <= 100 and term.lower() not in {t.lower() for t in terms}:
            terms.append(term)
    return terms[:20]


def vocabulary_terms(organization_name: str, contact_labels: list[str] = (), owner_words: str = "") -> list[str]:
    """Words this organization's callers say that speech-to-text would not expect.

    The organization's name first, then the names of the people and desks a caller may ask for, then
    the owner's own list (product names, staff names), one per line or comma. At most twenty.
    """
    extra = [label for label in contact_labels if label]
    extra += [part for part in re.split(r"[\n,،]", owner_words or "") if part.strip()]
    return stt_keyterms(organization_name, extra)


_EN_LETTER_NAMES = {"@": "at", ".": "dot", "-": "dash", "_": "underscore", "+": "plus"}
_AR_LETTER_NAMES = {"@": "آت", ".": "نقطة", "-": "شرطة", "_": "شرطة سفلية", "+": "زائد"}


def spell_out(text: str, language: str = "en") -> str:
    """A name or an email said one character at a time, so the caller can check it.

    "Sami@x.co" -> "S, A, M, I, at, X, dot, C, O". Digits are said as words. Spaces become a pause.
    """
    names = _AR_LETTER_NAMES if language == "ar" else _EN_LETTER_NAMES
    digits = _AR_DIGITS if language == "ar" else _EN_DIGITS
    sep = "، " if language == "ar" else ", "
    parts: list[str] = []
    for ch in ascii_digits(text or "").strip():
        if ch.isspace():
            if parts and parts[-1] != "...":
                parts.append("...")
        elif ch.isdigit():
            parts.append(digits[int(ch)])
        elif ch in names:
            parts.append(names[ch])
        elif ch.isalpha():
            parts.append(ch.upper())
    return sep.join(parts).replace(f"{sep}...{sep}", " ... ")


# --- Numbers -------------------------------------------------------------------------------------

# Arabic-Indic (U+0660..U+0669) and Eastern Arabic-Indic, used in Persian and Urdu (U+06F0..U+06F9).
_DIGIT_MAP = {ord(c): str(i) for i, c in enumerate("٠١٢٣٤٥٦٧٨٩")}
_DIGIT_MAP.update({ord(c): str(i) for i, c in enumerate("۰۱۲۳۴۵۶۷۸۹")})

_EN_DIGITS = ("zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine")
_AR_DIGITS = ("صفر", "واحد", "اثنين", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة")


def ascii_digits(text: str) -> str:
    """The same text with Arabic and Persian digits written as 0 to 9. Nothing else changes.

    Arabic speech-to-text can write a phone number as ٣١٧٥٥٥٠١٢٣. Without this it is rejected.
    """
    return (text or "").translate(_DIGIT_MAP)


def phone_digits(text: str) -> str:
    """Only the digits of a phone number, with a leading + kept. "(317) 555-0123" -> "3175550123"."""
    text = ascii_digits(text).strip()
    digits = re.sub(r"\D", "", text)
    if text.startswith("+"):
        return "+" + digits
    if text.startswith("00") and len(digits) > 2:  # 00 is the international prefix: 00966... is +966...
        return "+" + digits[2:]
    return digits


def group_digits(digits: str) -> list[str]:
    """Split digits into groups a person can hold in their head: threes, with a last group of four.

    "3175550123" -> ["317", "555", "0123"]. Never a group of one.
    """
    digits = re.sub(r"\D", "", digits)
    if len(digits) <= 4:
        return [digits] if digits else []
    groups = [digits[i : i + 3] for i in range(0, len(digits), 3)]
    if len(groups[-1]) == 1:
        groups[-2:] = [groups[-2] + groups[-1]]
    return groups


def read_back_number(number: str, language: str = "en") -> str:
    """A phone number as it should be said aloud to confirm it: every digit on its own, in groups.

    English: "three one seven, five five five, zero one two three". Digits are
    written as words so a voice never reads "555" as "five hundred fifty five". Arabic uses the
    Arabic digit words and the Arabic comma, so an Arabic voice reads them the same way.
    """
    digits = phone_digits(number)
    plus = digits.startswith("+")
    words = _AR_DIGITS if language == "ar" else _EN_DIGITS
    sep = "، " if language == "ar" else ", "
    bare = digits.lstrip("+")
    if plus and len(bare) == 11 and bare.startswith("1"):
        groups = ["1", *group_digits(bare[1:])]  # +1 and a ten digit US or Canadian number
    else:
        groups = group_digits(bare)
    spoken = [" ".join(words[int(d)] for d in group) for group in groups]
    if plus:
        spoken.insert(0, "زائد" if language == "ar" else "plus")
    return sep.join(spoken)


# --- Lines said by the system, not by the model ---------------------------------------------------

PHRASES: dict[str, dict[str, str]] = {
    # The caller spoke but nothing was understood.
    "repeat": {
        "en": "Sorry, I didn't catch that. Could you say it again?",
        "ar": "عفواً، ما سمعتك بوضوح. ممكن تعيد مرة ثانية؟",
    },
    # The caller has been silent for a while.
    "silence": {
        "en": "Are you still there?",
        "ar": "هل ما زلت معي؟",
    },
    "wrap_up": {
        "en": "We are near the time limit for this call.",
        "ar": "اقتربنا من نهاية الوقت المسموح لهذه المكالمة.",
    },
    # The receptionist keeps giving the same answer: end kindly instead of going round again.
    "loop": {
        "en": "I'm sorry, I don't seem to be able to help with this over the phone. Please try again later, or leave a message next time and someone will call you back.",
        "ar": "عذراً، يبدو أني لا أستطيع المساعدة في هذا عبر الهاتف. حاول مرة ثانية لاحقاً، أو اترك رسالة وسيتواصل معك أحد.",
    },
    # Said after the greeting when the organization's included minutes are used up (see usage.py).
    "limited": {
        "en": "Our line is limited right now, but I can take a message for the team.",
        "ar": "خطنا محدود حالياً، لكن أقدر آخذ رسالة للفريق.",
    },
    # Added to the greeting when the owner's greeting does not already say it is an AI.
    "ai_intro": {
        "en": "I'm the AI assistant.",
        "ar": "معك المساعد الآلي.",
    },
    # Added to the greeting when the owner may listen in.
    "monitored": {
        "en": "This call may be monitored.",
        "ar": "قد تتم متابعة هذه المكالمة.",
    },
    # Said when the owner takes over the call from the dashboard.
    "handover": {
        "en": "One moment, I'm connecting you with a member of our team now.",
        "ar": "لحظة من فضلك، أحوّلك الآن لأحد أعضاء الفريق.",
    },
    "goodbye": {
        "en": "Thank you for calling. Goodbye.",
        "ar": "شكراً لاتصالك. مع السلامة.",
    },
    # Live transfer: said while a staff phone rings, and once someone answered.
    "transfer_hold": {
        "en": "Please hold while I try to connect you.",
        "ar": "لحظة من فضلك، أحاول أوصلك الآن.",
    },
    "transfer_still_ringing": {
        "en": "Still ringing. Thank you for holding.",
        "ar": "ما زال يرن. شكراً على انتظارك.",
    },
    "transfer_connected": {
        "en": "You are now connected. Goodbye from the receptionist.",
        "ar": "تم توصيلك الآن. مع السلامة.",
    },
}


def phrase(name: str, language: str | None) -> str:
    """A system line in the caller's language. English when the language is unknown or unlisted."""
    lines = PHRASES[name]
    return lines.get(language or "en", lines["en"])
