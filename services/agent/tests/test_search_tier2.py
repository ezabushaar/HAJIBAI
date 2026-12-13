"""The audit's failing questions (Dec 13, 2026), kept as tests."""
from datetime import datetime, timezone

import pytest

from hajib_agent.models import KnowledgeItem
from hajib_agent.search import focused_snippet, rank

NOW = datetime(2026, 12, 13, tzinfo=timezone.utc)


def item(id, question, content, category="faq"):
    return KnowledgeItem(id, category, question, content, True, "test", NOW)


BARBER = [item("fade", "Fade", "Fade $30. Includes a line up."), item("hours", "Hours", "Open Tuesday to Saturday, 10 am to 7 pm.")]
BAKERY_AR = [
    item("cake", "أسعار الكيك", "الكيك الصغير بـ 25 دولار والكبير بـ 45 دولار."),
    item("open", "مواعيد العمل", "نفتح من الساعة 8 صباحًا حتى 9 مساءً."),
    item("delivery", "التوصيل", "التوصيل متاح داخل المدينة."),
    item("booking", "الحجز", "للحجز اتصل قبل يوم."),
    item("orders", "الطلبات", "نستقبل الطلبات الكبيرة قبل يومين."),
]
ENGLISH_ONLY = [item("hours-en", "Opening hours", "We open every day from 9 am to 10 pm."), item("price-en", "Prices", "Haircut $25, beard $10.")]


def top(query, items):
    hits = rank(query, items)
    return hits[0].item.id if hits else None


def test_synonyms_find_the_price():
    assert top("how much does a fade cost", BARBER) == "fade"


@pytest.mark.parametrize(
    "query,expected",
    [("بكم الكيك", "cake"), ("ايمتى بتفتحوا", "open"), ("امتى تفتحون", "open"), ("بتوصلوا", "delivery"),
     ("توصيل", "delivery"), ("عندكم أوردر", "orders"), ("ابغى احجز موعد", "booking")],
)
def test_dialect_arabic_finds_arabic_answers(query, expected):
    assert top(query, BAKERY_AR) == expected


@pytest.mark.parametrize("query,expected", [("متى تفتحون", "hours-en"), ("قديش الأسعار", "price-en")])
def test_arabic_questions_find_english_only_answers(query, expected):
    assert top(query, ENGLISH_ONLY) == expected


def test_a_similar_item_is_never_called_a_match():
    menu = "Menu: " + "; ".join(
        ["Chicken biryani $14", "Lamb kabob $18", "Falafel plate $11", "Hummus $6", "Lentil soup $5",
         "Chicken shawarma $13", "Fattoush $8", "Baklava $4"]
    )
    out = focused_snippet(menu, "lamb biryani price")
    assert "No exact match" in out and "Matching" not in out
    assert "Matching: Chicken biryani $14" in focused_snippet(menu, "chicken biryani price")
