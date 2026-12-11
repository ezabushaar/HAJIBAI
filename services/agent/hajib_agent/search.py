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


def words(text: str) -> list[str]:
    """The meaningful words of a text, stemmed, common filler removed."""
    out = []
    for word in _WORD.findall(normalize(text)):
        if word in _STOP or (len(word) < 2 and not word.isdigit()):
            continue
        stem = _stem(word)
        if stem and stem not in _STOP:
            out.append(stem)
    return out


@dataclass(frozen=True)
class Hit:
    item: KnowledgeItem
    score: float


# A long list (a product catalog, a price list, a menu) matches almost any question because it
# holds so many words. Unless the caller's words are in its title, it ranks below direct answers.
_LIST_WEIGHT = 0.6
# Weaker matches than this share of the best one are dropped: they only add noise for the model.
_KEEP_SHARE = 0.35


@dataclass(frozen=True)
class _Doc:
    item: KnowledgeItem
    counts: dict
    length: int
    title: frozenset
    is_list: bool


class Index:
    """One organization's knowledge, read into word counts once.

    Building it reads every word once; a search afterwards only looks the caller's few words up.
    Built once per organization and reused across questions and calls (see tools.KnowledgeCache),
    so a business with thousands of long entries costs the same per question as one with ten.
    """

    def __init__(self, items: Sequence[KnowledgeItem]) -> None:
        docs = []
        frequency: dict[str, int] = {}
        for item in items:
            body = words(item.content)
            title = words(item.question)
            counts: dict[str, int] = {}
            for token in body:
                counts[token] = counts.get(token, 0) + 1
            for token in title:
                counts[token] = counts.get(token, 0) + _TITLE_WEIGHT
            for token in counts:
                frequency[token] = frequency.get(token, 0) + 1
            docs.append(_Doc(item, counts, len(body) + _TITLE_WEIGHT * len(title), frozenset(title), is_list(item.content)))
        self.docs = docs
        self.frequency = frequency
        self.average = (sum(d.length for d in docs) / len(docs)) if docs else 1.0
        self.average = self.average or 1.0

    def __len__(self) -> int:
        return len(self.docs)


def rank(query: str, items: "Sequence[KnowledgeItem] | Index", limit: int = 3) -> list[Hit]:
    """The best matching pieces, best first. An empty list means: nothing good enough, do not guess."""
    wanted = list(dict.fromkeys(words(query)))
    if not wanted or not items:
        return []
    index = items if isinstance(items, Index) else Index(items)
    total = len(index.docs)
    containing = {token: index.frequency.get(token, 0) for token in wanted}

    hits = []
    for doc in index.docs:
        counts = doc.counts
        matched = [token for token in wanted if token in counts]
        # One distinctive word is enough for a short question. A long one needs more than a single
        # stray word in common, or callers would be read something unrelated.
        if not matched or (len(wanted) > 2 and len(matched) < 2 and len(matched) / len(wanted) < 0.5):
            continue
        score = 0.0
        for token in matched:
            idf = math.log(1 + (total - containing[token] + 0.5) / (containing[token] + 0.5))
            tf = counts[token]
            score += idf * tf * (_K1 + 1) / (tf + _K1 * (1 - _B + _B * doc.length / index.average))
        score *= len(matched) / len(wanted) ** 0.5
        if doc.item.category == "faq":
            score *= _ANSWER_BOOST
        if doc.is_list and not any(token in doc.title for token in matched):
            score *= _LIST_WEIGHT
        hits.append(Hit(doc.item, score))
    hits.sort(key=lambda hit: -hit.score)
    if hits:
        floor = hits[0].score * _KEEP_SHARE
        hits = [hit for hit in hits if hit.score >= floor]
    return hits[:limit]


_PIECES = re.compile(r"\s*(?:;|\n|\u2022|\s\|\s)\s*")
_SENTENCES = re.compile(r"(?<=[.!?\u061f])\s+")
LIST_EXAMPLES = 5


def is_list(text: str) -> bool:
    """A catalog, price list or menu rather than an answer: many short pieces one after another."""
    pieces = [p for p in _PIECES.split(text or "") if p.strip()]
    return len(pieces) >= 8 and sum(len(p) for p in pieces) / len(pieces) < 90


def focused_snippet(text: str, query: str, limit: int = SNIPPET_CHARS) -> str:
    """The part of one entry that answers this question, short enough to say on the phone.

    A list is never read out whole: its opening words, how many entries it has, and up to five
    entries that match the caller's words (or the first five). Ordinary text keeps its first
    sentence and then the sentences that share the caller's words, in their own order.
    """
    text = (text or "").strip()
    wanted = set(words(query))
    if is_list(text):
        pieces = [p.strip() for p in _PIECES.split(text) if p.strip()]
        lead = ""
        first = pieces[0]
        if ": " in first:  # "Products listed on the website: A; B" (a time like 9:30 has no space)
            lead, pieces[0] = (part.strip() for part in first.rsplit(": ", 1))
        # Words already in the opening (usually the brand or the list's name) match every entry,
        # so only the caller's other words pick entries out.
        picking = wanted - set(words(lead))
        scored = [(len(picking & set(words(p))), i) for i, p in enumerate(pieces)] if picking else []
        best = sorted((pair for pair in scored if pair[0]), key=lambda pair: (-pair[0], pair[1]))
        matching = [pieces[i] for _, i in sorted(best[:LIST_EXAMPLES], key=lambda pair: pair[1])]
        shown = matching or pieces[:LIST_EXAMPLES]
        label = "Matching" if matching else "For example"
        out = f"{lead} ({len(pieces)} entries in all. {label}: {'; '.join(shown)})".strip()
        return out if len(out) <= limit else out[: limit - 1].rstrip() + "…"
    if len(text) <= limit:
        return text
    sentences = [s for s in _SENTENCES.split(text) if s.strip()]
    if len(sentences) < 2:
        return snippet(text, limit)
    keep = {0}
    used = len(sentences[0])
    ranked = sorted(range(1, len(sentences)), key=lambda i: -len(wanted & set(words(sentences[i]))))
    for i in ranked:
        if used + len(sentences[i]) + 1 > limit:
            continue
        if not wanted & set(words(sentences[i])) and used > limit // 2:
            continue
        keep.add(i)
        used += len(sentences[i]) + 1
    out = " ".join(sentences[i] for i in sorted(keep))
    return out if len(out) <= limit else snippet(out, limit)


def snippet(text: str, limit: int = SNIPPET_CHARS) -> str:
    """Short enough to read from during a call."""
    text = text.strip()
    if len(text) <= limit:
        return text
    cut = text[:limit]
    stop = max(cut.rfind(". "), cut.rfind("\n"), cut.rfind("؟ "), cut.rfind("! "))
    return (cut[: stop + 1] if stop > limit // 2 else cut).strip()
