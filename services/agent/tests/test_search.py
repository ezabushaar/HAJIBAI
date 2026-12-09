from datetime import datetime, timezone

import pytest

from hajib_agent.models import KnowledgeItem
from hajib_agent.search import SNIPPET_CHARS, normalize, rank, snippet, words

NOW = datetime(2026, 12, 8, tzinfo=timezone.utc)


def item(id, question, content, category="page"):
    return KnowledgeItem(id, category, question, content, True, "test", NOW)


SHOP = [
    item("parking", "Cedar Grill: Parking", "Free parking is behind the building. Enter from Oak Avenue after 5 pm."),
    item("returns", "Returns policy", "Unopened items can be returned within 30 days with the receipt. Opened items are final sale.", "note"),
    item("delivery", "Cedar Grill: Delivery", "We deliver within five miles for orders over 30 dollars. Delivery takes about 45 minutes."),
    item("about", "Cedar Grill: Welcome", "A family restaurant that has served the neighbourhood since 1998, with a wood grill and a daily soup."),
    item("wholesale", "Wholesale accounts", "Wholesale pricing is available to registered stores. Minimum order is 500 dollars.", "note"),
    item("ar-hours", "ساعات العمل", "نفتح يوميًا من الساعة 9 صباحًا حتى 10 مساءً، ما عدا يوم الجمعة.", "note"),
    item("ar-prices", "الأسعار", "تبدأ أسعار الجملة من 500 دولار للطلب الواحد.", "note"),
]


def top(query, items=SHOP):
    hits = rank(query, items)
    return hits[0].item.id if hits else None


class TestWords:
    def test_drops_filler_and_keeps_meaning(self):
        assert words("Do you have any parking at the restaurant?") == ["park", "restaurant"]

    @pytest.mark.parametrize(
        "family",
        [
            ["close", "closes", "closed", "closing"],
            ["open", "opens", "opened", "opening"],
            ["price", "prices", "pricing", "priced"],
            ["deliver", "delivers", "delivered", "delivering", "delivery", "deliveries"],
            ["return", "returns", "returned", "returning"],
            ["policy", "policies"],
            ["ship", "ships", "shipped", "shipping"],
            ["locate", "located", "location", "locations"],
            ["box", "boxes"],
            ["class", "classes"],
            ["hour", "hours"],
        ],
    )
    def test_one_family_of_words_meets(self, family):
        assert len({tuple(words(word)) for word in family}) == 1, [words(w) for w in family]

    def test_does_not_merge_unrelated_words(self):
        assert words("bus") != words("business") and words("price") != words("prize") and words("open") != words("opinion")

    def test_arabic_spelling_variants_meet(self):
        assert words("الأسعار") == words("اسعار") == words("أَسْعَار")
        assert words("مدرسة") == words("مدرسه") and words("إلى المستشفى") == words("مستشفي")
        assert normalize("١٢٣ ـــ") .startswith("123")

    def test_numbers_survive(self):
        assert "30" in words("within 30 days") and "5" in words("after 5 pm")

    def test_only_filler_means_nothing_to_search(self):
        assert words("what is it?") == [] and words("هل هذا في") == [] and words("") == []


class TestRank:
    @pytest.mark.parametrize(
        "query,expected",
        [
            ("parking", "parking"),
            ("where can I park my car", "parking"),
            ("can I return an opened item", "returns"),
            ("return policy", "returns"),
            ("do you deliver", "delivery"),
            ("how long does delivery take", "delivery"),
            ("minimum wholesale order", "wholesale"),
            ("wholesale prices", "wholesale"),
            ("متى تفتحون", None),  # no shared word with the Arabic note: better nothing than a guess
            ("ساعات العمل", "ar-hours"),
            ("ما هي الاسعار", "ar-prices"),
            ("أسعار الجملة", "ar-prices"),
        ],
    )
    def test_finds_the_right_piece(self, query, expected):
        assert top(query) == expected

    def test_nothing_good_enough_means_nothing(self):
        assert rank("do you sell gift cards", SHOP) == []
        assert rank("what is the weather tomorrow", SHOP) == []

    def test_a_long_question_needs_more_than_one_stray_word(self):
        # "order" appears in the wholesale note, and nothing else matches.
        assert rank("can I change the colour of my custom cake order by email", SHOP) == []

    def test_empty_inputs(self):
        assert rank("", SHOP) == [] and rank("parking", []) == [] and rank("what is it", SHOP) == []

    def test_the_owners_own_answer_outranks_website_text(self):
        items = SHOP + [item("faq-parking", "Where can I park?", "Park in the lot behind the building.", "faq")]
        assert top("parking", items) == "faq-parking"
        assert [h.item.id for h in rank("parking", items)][:2] == ["faq-parking", "parking"]

    def test_a_word_in_the_title_counts_for_more(self):
        items = [
            item("mention", "Welcome", "We have a wood grill, parking, a patio and a daily soup for everyone who visits us."),
            item("titled", "Parking", "The lot is behind the building."),
        ]
        assert top("parking", items) == "titled"

    def test_returns_at_most_the_limit_best_first(self):
        items = [item(f"p{n}", "Parking", f"Parking note {n}. " + "parking " * n) for n in range(1, 8)]
        hits = rank("parking", items, limit=3)
        assert len(hits) == 3 and hits[0].score >= hits[1].score >= hits[2].score

    def test_handles_five_hundred_pieces(self):
        items = [item(f"n{n}", f"Topic {n}", f"Filler text about subject number {n} and nothing else of note.") for n in range(499)]
        items.append(item("needle", "Gift cards", "Gift cards are sold at the front desk in any amount."))
        assert top("gift card", items) == "needle"


class TestSnippet:
    def test_short_text_is_untouched(self):
        assert snippet("  Open daily.  ") == "Open daily."

    def test_long_text_is_cut_at_a_sentence_end(self):
        text = "We roast our own coffee every morning. " * 60
        out = snippet(text)
        assert len(out) <= SNIPPET_CHARS and out.endswith(".")

    def test_text_with_no_sentence_ends_is_still_cut(self):
        assert len(snippet("x" * 5000)) == SNIPPET_CHARS


class TestSynonyms:
    @pytest.mark.parametrize(
        "group",
        [
            ["cost", "price", "fees", "سعر", "الأسعار", "تكلفة"],
            ["address", "location", "عنوان", "الموقع"],
            ["shipping", "delivery", "توصيل"],
            ["appointment", "booking", "reservation", "حجز", "موعد"],
            ["refund", "returns", "استرجاع"],
        ],
    )
    def test_words_for_the_same_thing_meet(self, group):
        assert len({tuple(words(word)) for word in group}) == 1, [words(w) for w in group]

    def test_a_cost_question_finds_the_price_list(self):
        assert top("How much does a wholesale order cost?") == "wholesale"

    def test_an_arabic_question_finds_english_knowledge(self):
        assert top("هل عندكم توصيل؟") == "delivery"

    def test_an_english_question_finds_arabic_knowledge(self):
        assert top("What are your prices?") in ("ar-prices", "wholesale")

    def test_unrelated_words_are_not_folded(self):
        assert words("close") != words("hours")
