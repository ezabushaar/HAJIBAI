"""Appointment requests, orders and the service menu."""
from __future__ import annotations

import json
from datetime import datetime, timezone

import pytest

from hajib_agent.fixtures import DEMO_A_NUMBER, demo_repository
from hajib_agent.models import Message, Service
from hajib_agent.prompt import BOOKINGS, build_instructions
from hajib_agent.supabase_repo import SupabaseRepository
from hajib_agent.tenant import resolve_tenant
from hajib_agent.tools import ToolBox

NOW = datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc)
ORG = "aaaaaaaa-0000-0000-0000-000000000001"


@pytest.fixture
def repo():
    return demo_repository()


def box(repo):
    return ToolBox(repo, resolve_tenant(repo, DEMO_A_NUMBER), clock=lambda: NOW)


class TestMenu:
    def test_no_menu(self, repo):
        result = box(repo).get_services()
        assert not result.ok and result.data["reason"] == "no_menu"

    def test_menu_in_order_with_owner_prices(self, repo):
        repo.org("org-a").services += [
            Service("Beard trim", "from $10", position=2),
            Service("Haircut", "$25", "Includes a wash", position=1),
            Service("Hidden", "$5", active=False),
            Service("Colour", ""),
        ]
        data = box(repo).get_services().data
        assert data["services"] == [
            {"name": "Colour", "price": "not listed", "about": ""},
            {"name": "Haircut", "price": "$25", "about": "Includes a wash"},
            {"name": "Beard trim", "price": "from $10", "about": ""},
        ]

    def test_other_organizations_menu_is_not_read(self, repo):
        repo.org("org-b").services.append(Service("Beta only", "$1"))
        assert not box(repo).get_services().ok


class TestAppointment:
    def test_saved_as_a_request(self, repo):
        result = box(repo).request_appointment("Test Caller", "317 555 0123", "Friday  afternoon", "a haircut", "Haircut")
        assert result.ok and "not booked" in result.data["next"]
        msg = repo.messages("org-a")[0]
        assert msg.kind == "appointment"
        assert msg.details == {"preferred_time": "Friday afternoon", "service": "Haircut"}
        assert msg.summary == "Appointment request for Haircut: a haircut. Prefers Friday afternoon."

    def test_needs_a_time(self, repo):
        assert box(repo).request_appointment("Test Caller", "3175550123", " ", "x").data["reason"] == "invalid_time"
        assert repo.messages("org-a") == []

    def test_needs_a_good_callback(self, repo):
        assert box(repo).request_appointment("Test Caller", "12", "Monday", "x").data["reason"] == "invalid_callback"


class TestOrder:
    def test_saved_with_items(self, repo):
        items = [{"item": " Kunafa ", "quantity": 2}, {"item": "Mint tea", "quantity": "1"}]
        result = box(repo).take_order("Test Caller", "+13175550123", items, "6 pm", "extra napkins")
        assert result.ok and "do not give a total" in result.data["next"]
        msg = repo.messages("org-a")[0]
        assert msg.kind == "order"
        assert msg.details == {
            "items": [{"item": "Kunafa", "quantity": 2}, {"item": "Mint tea", "quantity": 1}],
            "pickup_time": "6 pm",
            "notes": "extra napkins",
        }
        assert msg.summary == "Order: 2 x Kunafa, 1 x Mint tea. Pickup 6 pm. Notes: extra napkins"

    @pytest.mark.parametrize(
        "items,reason",
        [
            ([], "invalid_items"),
            ([{"item": "", "quantity": 1}], "invalid_items"),
            ([{"item": "Tea", "quantity": 0}], "invalid_quantity"),
            ([{"item": "Tea", "quantity": "lots"}], "invalid_quantity"),
            ([{"item": "Tea", "quantity": 1000}], "invalid_quantity"),
            (["Tea"], "invalid_items"),
            ([{"item": "Tea", "quantity": 1}] * 31, "invalid_items"),
        ],
    )
    def test_bad_items(self, repo, items, reason):
        assert box(repo).take_order("Test Caller", "3175550123", items, "6 pm").data["reason"] == reason
        assert repo.messages("org-a") == []

    def test_needs_a_pickup_time(self, repo):
        assert box(repo).take_order("Test Caller", "3175550123", [{"item": "Tea", "quantity": 1}], "").data["reason"] == "invalid_time"


def test_prompt_has_the_booking_rules():
    ctx = resolve_tenant(demo_repository(), DEMO_A_NUMBER)
    text = build_instructions(ctx.config)
    assert BOOKINGS in text and "Never add up a total" in BOOKINGS


class Fake:
    def __init__(self, rows=None):
        self.requests = []
        self.rows = rows or []

    def __call__(self, method, url, headers, body):
        self.requests.append((method, url, body))
        if method == "POST":
            return [{"id": "m1", **json.loads(body)}]
        return self.rows


class TestSupabase:
    def test_plain_message_sends_no_kind(self):
        api = Fake()
        SupabaseRepository("https://example.supabase.co", "key", api).save_message(
            Message("", ORG, "Test", "3175550123", "Hi", "normal")
        )
        assert "kind" not in json.loads(api.requests[0][2])

    def test_order_sends_kind_and_details(self):
        api = Fake()
        SupabaseRepository("https://example.supabase.co", "key", api).save_message(
            Message("", ORG, "Test", "3175550123", "Order", "normal", kind="order", details={"pickup_time": "6 pm"})
        )
        row = json.loads(api.requests[0][2])
        assert row["kind"] == "order" and row["details"] == {"pickup_time": "6 pm"}

    def test_services_are_read(self):
        api = Fake([{"name": "Haircut", "price": "$25", "description": None, "position": 1, "active": True}])
        rows = SupabaseRepository("https://example.supabase.co", "key", api).services(ORG)
        assert rows == [Service("Haircut", "$25", "", 1, True)]
        assert f"organization_id=eq.{ORG}" in api.requests[0][1]
