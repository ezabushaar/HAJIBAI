"""Finding the right piece of approved knowledge for a caller's question.

Plain word matching with sensible ranking, in English and Arabic. No outside service: it runs
inside the call, on the few hundred pieces one organization can hold. Pure, so it can be tested.
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass
from typing import Sequence

from .models import KnowledgeItem

SNIPPET_CHARS = 700
_K1 = 1.4
_B = 0.6
# The owner's own question-and-answer pairs outrank text read from a website or a note.
_ANSWER_BOOST = 1.5
_TITLE_WEIGHT = 2

_AR_MARKS = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")  # vowel marks and stretching
_AR_FOLD = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"})
_AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
_WORD = re.compile(r"[^\W_]+", re.UNICODE)

_STOP = frozenset(
    """a an the and or but if of to in on at by for from with about as is are was were be been being am do does did
    have has had having i me my we our you your he she it its they them their this that these those what which who whom
    whose when where why how can could would should will shall may might must not no yes so than then there here also
    just very too any some all each please tell know want need like get got give gave say said ask asking
    في من على الى عن مع هل ما ماذا هذا هذه ذلك تلك هو هي هم انا نحن انت انتم كان كانت يكون او ثم لا نعم لو اذا ان
    كل بعض اي لدي لديكم عندكم عندك لكم لي الي كيف اين متى لماذا كم""".split()
)


def normalize(text: str) -> str:
    """Lower case, Arabic letters in one spelling, Arabic digits as Western digits."""
    return _AR_MARKS.sub("", text.lower()).translate(_AR_FOLD).translate(_AR_DIGITS)


_DOUBLED = re.compile(r"([b-df-hj-np-tv-z])\1$")


def _stem(word: str) -> str:
    """A light stemmer, applied the same way to questions and to knowledge.

    It only has to make one family of words meet: close, closes, closed and closing; price, prices
    and pricing; deliver, delivery and deliveries; "الأسعار" and "أسعار". It does not have to be
    correct English or Arabic grammar.
    """
    if not ("a" <= word[0] <= "z"):
        for prefix in ("وال", "بال", "لل", "ال"):
            if word.startswith(prefix) and len(word) - len(prefix) >= 3:
                return word[len(prefix) :]
        return word
    if len(word) > 4 and word.endswith("ies"):
        word = word[:-3] + "y"
    elif len(word) > 4 and word.endswith(("sses", "xes", "ches", "shes", "zes")):
        word = word[:-2]
    elif len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us", "is")):
        word = word[:-1]
    if len(word) > 5 and word.endswith("ing"):
        word = _DOUBLED.sub(r"\1", word[:-3])
    elif len(word) > 4 and word.endswith("ed"):
        word = _DOUBLED.sub(r"\1", word[:-2])
    elif len(word) > 6 and word.endswith("ion"):
        word = word[:-3]
    if len(word) > 4 and word.endswith("e"):
        word = word[:-1]
    elif len(word) > 5 and word.endswith("y"):
        word = word[:-1]
    return word


# Words callers use for the same thing, in English and Arabic. Each group is folded into one
# English word, on both sides: the caller's question and the knowledge. So "how much does it cost"
# finds "Prices", and "كم السعر" finds an English price list. Kept to words whose meaning does not
# change between businesses; "close" is left out because it also means near.
_SYNONYM_GROUPS: dict[str, tuple[str, ...]] = {
    "price": ("price", "prices", "pricing", "cost", "costs", "fee", "fees", "charge", "charges", "rate", "rates",
              "سعر", "اسعار", "السعر", "الاسعار", "ثمن", "تكلفه", "التكلفه", "رسوم"),
    "hours": ("hours", "hour", "timing", "timings", "دوام", "الدوام", "ساعات", "مواعيد"),
    "address": ("address", "location", "located", "directions", "عنوان", "العنوان", "موقع", "الموقع", "مكان", "المكان"),
    "delivery": ("delivery", "deliver", "delivers", "delivering", "deliveries", "shipping", "ship", "ships",
                 "توصيل", "التوصيل", "شحن", "الشحن"),
    "booking": ("booking", "book", "appointment", "appointments", "reservation", "reservations", "reserve",
                "حجز", "الحجز", "موعد"),
    "refund": ("refund", "refunds", "return", "returns", "returned", "exchange", "استرجاع", "استبدال", "ارجاع"),
    "parking": ("parking", "park", "مواقف", "موقف"),
}
_SYNONYMS: dict[str, str] = {}
for _canon, _members in _SYNONYM_GROUPS.items():
    for _member in _members:
        _SYNONYMS[normalize(_member)] = _canon
        _SYNONYMS.setdefault(_stem(normalize(_member)), _canon)


def words(text: str) -> list[str]:
    """The meaningful words of a text, stemmed, common filler removed, synonyms folded together."""
    out = []
    for word in _WORD.findall(normalize(text)):
        if word in _STOP or (len(word) < 2 and not word.isdigit()):
            continue
        stem = _stem(word)
        canon = _SYNONYMS.get(word) or _SYNONYMS.get(stem)
        if canon:
            stem = _stem(canon)
        if stem and stem not in _STOP:
            out.append(stem)
    return out


@dataclass(frozen=True)
class Hit:
    item: KnowledgeItem
    score: float


def rank(query: str, items: Sequence[KnowledgeItem], limit: int = 3) -> list[Hit]:
    """The best matching pieces, best first. An empty list means: nothing good enough, do not guess."""
    wanted = list(dict.fromkeys(words(query)))
    if not wanted or not items:
        return []
    docs = []
    for item in items:
        body = words(item.content)
        title = words(item.question)
        counts: dict[str, int] = {}
        for token in body:
            counts[token] = counts.get(token, 0) + 1
        for token in title:
            counts[token] = counts.get(token, 0) + _TITLE_WEIGHT
        docs.append((item, counts, len(body) + _TITLE_WEIGHT * len(title)))
    average = sum(length for _, _, length in docs) / len(docs) or 1.0
    containing = {token: sum(1 for _, counts, _ in docs if token in counts) for token in wanted}

    hits = []
    for item, counts, length in docs:
        matched = [token for token in wanted if token in counts]
        # One distinctive word is enough for a short question. A long one needs more than a single
        # stray word in common, or callers would be read something unrelated.
        if not matched or (len(wanted) > 2 and len(matched) < 2 and len(matched) / len(wanted) < 0.5):
            continue
        score = 0.0
        for token in matched:
            idf = math.log(1 + (len(docs) - containing[token] + 0.5) / (containing[token] + 0.5))
            tf = counts[token]
            score += idf * tf * (_K1 + 1) / (tf + _K1 * (1 - _B + _B * length / average))
        score *= len(matched) / len(wanted) ** 0.5
        if item.category == "faq":
            score *= _ANSWER_BOOST
        hits.append(Hit(item, score))
    hits.sort(key=lambda hit: -hit.score)
    return hits[:limit]


def snippet(text: str) -> str:
    """Short enough to read from during a call."""
    text = text.strip()
    if len(text) <= SNIPPET_CHARS:
        return text
    cut = text[:SNIPPET_CHARS]
    stop = max(cut.rfind(". "), cut.rfind("\n"), cut.rfind("؟ "), cut.rfind("! "))
    return (cut[: stop + 1] if stop > SNIPPET_CHARS // 2 else cut).strip()
