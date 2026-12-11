"""Guards so no business, of any size or shape, makes the receptionist slow or vague.

What went wrong once (Brothers Wholesale, December 2026): 433 entries, 250 of them long product
lists. Every lookup froze the call while the database answered, and product lists came back as
2,000 characters of item codes. These tests hold the fixes for every tenant, with ten times that
much knowledge.
"""
from __future__ import annotations

import asyncio
import random
import time
from datetime import datetime, timezone

import pytest

from hajib_agent.agent import _off, save_call_end
from hajib_agent.models import KnowledgeItem, ToolResult
from hajib_agent.search import Index, focused_snippet, is_list, rank
from hajib_agent.tools import KNOWLEDGE, MAX_RESULT_CHARS, KnowledgeCache, ToolBox

NOW = datetime(2026, 12, 11, 18, 0, tzinfo=timezone.utc)
BRANDS = [f"brand{i:04d}" for i in range(1500)]
FAQ = [
    ("When are you open? Business hours", "Monday to Friday 9 AM to 7 PM, Saturday 9 AM to 6 PM, closed Sunday."),
    ("Do you deliver? Delivery and shipping", "We offer next-day delivery across the state, free on orders over 2,000 dollars."),
    ("How do I open an account?", "Fill in the form on our website with your resale certificate and ID."),
    ("Where are you located?", "35 North Lynhurst Drive, Indianapolis."),
]


def _item(i, question, answer, category="note"):
    return KnowledgeItem(id=str(i), category=category, question=question, content=answer, approved=True, source="test", updated_at=NOW)


def big_catalog(entries=5000, seed=7):
    """A large business: a few direct answers and thousands of long product lists."""
    rng = random.Random(seed)
    items = [_item(f"faq{i}", q, a) for i, (q, a) in enumerate(FAQ)]
    for i in range(entries):
        brand = BRANDS[i % len(BRANDS)]
        products = "; ".join(
            f"{brand.upper()} {rng.choice(['GLASS', 'DELIVERY BOX', 'OPEN TOP', 'HOURS PACK', 'TIP'])} {rng.randint(1, 99)}CT SKU{rng.randint(1000, 9999)}"
            for _ in range(rng.randint(20, 60))
        )
        items.append(_item(f"p{i}", f"Do you carry {brand}? {brand.upper()} products", f"Yes, we carry {brand.upper()}. Products listed on the website: {products}"))
    return items


class FakeRepo:
    def __init__(self, items, delay=0.0):
        self.items, self.delay, self.reads = items, delay, 0

    def knowledge(self, org):
        self.reads += 1
        time.sleep(self.delay)
        return list(self.items)

    def record_gap(self, org, question):
        pass


class Ctx:
    organization_id = "org-big"

    class config:
        timezone = "America/Indiana/Indianapolis"


@pytest.fixture(scope="module")
def catalog():
    return big_catalog()


@pytest.fixture(scope="module")
def index(catalog):
    return Index(catalog)


class TestLargeKnowledge:
    def test_index_builds_in_reasonable_time(self, catalog):
        started = time.perf_counter()
        Index(catalog)
        assert time.perf_counter() - started < 15  # once per minute per business, off the call's loop

    @pytest.mark.parametrize("query", ["hours open", "delivery", "open account", "brand0042", "location address"])
    def test_each_question_is_fast(self, index, query):
        started = time.perf_counter()
        rank(query, index)
        assert time.perf_counter() - started < 0.25

    @pytest.mark.parametrize(
        "query,expected",
        [("hours open", "faq0"), ("delivery deliver", "faq1"), ("open account", "faq2"), ("location address", "faq3")],
    )
    def test_direct_answers_beat_product_lists(self, index, query, expected):
        """Product lists hold words like 'delivery' and 'open'; the direct answer must still win."""
        assert rank(query, index)[0].item.id == expected

    def test_a_brand_question_finds_the_brand(self, index):
        assert rank("brand0042", index)[0].item.question.startswith("Do you carry brand0042")

    def test_what_the_model_reads_stays_short(self, catalog):
        box = ToolBox(FakeRepo(catalog), Ctx(), clock=lambda: NOW)
        for query in ["hours open", "delivery", "brand0042 glass", "tip 12ct"]:
            out = box.search_knowledge(query, query)
            if out.ok:
                total = sum(len(s["text"]) for s in out.data["snippets"])
                assert total <= MAX_RESULT_CHARS


class TestListsAreSummarized:
    LIST = "Yes, we carry AFNAN. Products listed on the website: " + "; ".join(
        [f"AFNAN {name} EAU DE PARFUM 100ML" for name in ["9PM", "9AM DIVE", "SUPREMACY", "TURATHI", "MODEST", "RARE CARBON", "HIMMAT", "ZIMAYA", "QAED"]]
    )

    def test_a_catalog_is_recognised(self):
        assert is_list(self.LIST)
        assert not is_list(FAQ[1][1])

    def test_a_catalog_is_counted_and_matched_not_read_out(self):
        out = focused_snippet(self.LIST, "afnan supremacy")
        assert out.startswith("Yes, we carry AFNAN.")
        assert "9 entries in all" in out and "SUPREMACY" in out and "9PM" not in out

    def test_without_a_match_a_few_examples_are_given(self):
        out = focused_snippet(self.LIST, "afnan")
        assert "AFNAN 9PM" in out  # every entry matches 'afnan', so the first five are shown
        assert out.count(";") <= 4

    def test_long_prose_keeps_the_sentences_that_answer(self):
        text = "We are a wholesaler. " * 30 + "Parking is behind the building on Lynhurst Drive. " + "We value our customers. " * 20
        out = focused_snippet(text, "parking")
        assert "Parking is behind the building" in out and len(out) <= 700


class TestNothingFreezesTheCall:
    def test_slow_database_work_does_not_stop_the_call(self):
        """While a lookup waits on the database, the call's loop keeps running (audio, listening, voice)."""

        def slow_lookup():
            time.sleep(0.5)
            return ToolResult(ok=True, data={})

        async def main():
            ticks = 0

            async def heartbeat():
                nonlocal ticks
                while True:
                    await asyncio.sleep(0.02)
                    ticks += 1

            beat = asyncio.create_task(heartbeat())
            result = await _off(slow_lookup)
            beat.cancel()
            return result, ticks

        result, ticks = asyncio.run(main())
        assert result.ok and ticks >= 15

    def test_a_stuck_lookup_gives_up_and_offers_a_person(self, monkeypatch):
        import hajib_agent.agent as agent

        monkeypatch.setattr(agent, "TOOL_TIMEOUT_SECONDS", 0.2)
        result = asyncio.run(_off(lambda: time.sleep(2)))
        assert not result.ok and result.offer_human and result.data["reason"] == "timed_out"

    def test_a_failing_lookup_offers_a_person(self):
        def broken():
            raise RuntimeError("database down")

        result = asyncio.run(_off(broken))
        assert not result.ok and result.offer_human


class TestKnowledgeIsReadOnce:
    def test_calls_of_the_same_business_share_one_read(self, catalog):
        repo = FakeRepo(catalog[:50])
        for _ in range(5):
            ToolBox(repo, Ctx(), clock=lambda: NOW).search_knowledge("hours")
        assert repo.reads == 1

    def test_changes_are_picked_up_after_the_fresh_window(self):
        cache = KnowledgeCache()
        repo = FakeRepo([_item("a", "Q", "A")])
        cache.items(repo, "org", now=100.0)
        cache.items(repo, "org", now=100.0 + KnowledgeCache.FRESH_SECONDS - 1)
        assert repo.reads == 1
        cache.items(repo, "org", now=100.0 + KnowledgeCache.FRESH_SECONDS + 1)
        assert repo.reads == 2

    def test_preload_means_the_first_question_does_not_wait(self):
        repo = FakeRepo([_item("a", "When are you open?", "Nine to five.")], delay=0.3)
        box = ToolBox(repo, Ctx(), clock=lambda: NOW)
        box.preload()
        started = time.perf_counter()
        assert box.search_knowledge("open").ok
        assert time.perf_counter() - started < 0.1


class TestCallRecordIsKept:
    def test_transcript_is_saved_before_the_summary_is_written(self):
        saved = []

        def save(org, call_id, kept, summary, reason, tags):
            saved.append((kept, summary))

        async def never_finishes():
            await asyncio.sleep(10)

        summary = asyncio.run(save_call_end(save, "org", "c1", [{"role": "caller", "text": "hi"}], "caller_hung_up", [], never_finishes, timeout=0.1))
        assert summary is None
        assert saved == [([{"role": "caller", "text": "hi"}], None)]

    def test_summary_is_added_when_it_is_ready(self):
        saved = []

        async def quick():
            return "Caller asked about hours."

        asyncio.run(save_call_end(lambda *a: saved.append(a[3]), "org", "c1", [], "done", [], quick))
        assert saved == [None, "Caller asked about hours."]
