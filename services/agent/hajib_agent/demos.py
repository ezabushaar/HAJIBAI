"""Public demo calls from the website's industry pages. Made-up businesses, nothing real.

A visitor presses "Talk to Hajib" on, say, the restaurants page. The website creates a dispatch
with {"mode": "demo", "industry": "restaurants"}; only the website can create dispatches. The
receptionist then answers as a fictional business from this file, for at most two minutes. Nothing
is logged, saved or sent anywhere.
"""
from __future__ import annotations

import json
from datetime import datetime, time, timezone

from .models import HoursWindow, KnowledgeItem, ReceptionistConfig
from .repository import InMemoryRepository

DEMO_MINUTES = 2
_UPDATED = datetime(2026, 12, 1, tzinfo=timezone.utc)
_TZ = "America/Indiana/Indianapolis"


def _faq(org: str, n: int, question: str, answer: str) -> KnowledgeItem:
    return KnowledgeItem(f"{org}-{n}", "faq", question, answer, True, "demo business, made up", _UPDATED)


# industry -> (business name, greeting, persona, takes orders, hours (days, opens, closes), answers)
DEMOS: dict[str, dict] = {
    "restaurants": {
        "name": "Bayt Grill (demo)",
        "greeting": "Thank you for calling Bayt Grill. I'm the AI assistant. I can take your order, or answer any question. How can I help?",
        "orders": True,
        "order_notes": "Pickup or delivery within 5 miles. Orders are ready in about 25 minutes. This is a demo, so no real order is placed.",
        "hours": (range(0, 7), time(11), time(23)),
        "faq": [
            ("What is on the menu and what does it cost?", "Chicken shawarma plate $14.99, beef shawarma plate $16.99, falafel wrap $9.99, mixed grill for two $39.99, hummus $6.99, baklava $4.99. Halal."),
            ("Do you deliver?", "Yes, within 5 miles, $3.99 delivery fee, free over $40."),
            ("Do you do catering?", "Yes. Trays for 10 to 200 guests, with 48 hours notice."),
            ("Is the food halal?", "Yes, all meat is halal."),
            ("Where are you?", "1200 Main Street, with free parking behind the building."),
        ],
    },
    "clinics": {
        "name": "Northside Family Clinic (demo)",
        "greeting": "Thank you for calling Northside Family Clinic. I'm the clinic's AI assistant. How can I help you today?",
        "orders": False,
        "hours": (range(0, 5), time(8), time(17)),
        "faq": [
            ("Do you take new patients?", "Yes, adults and children. New patient visits are on weekday mornings."),
            ("Which insurance do you accept?", "Most major plans, including Anthem, UnitedHealthcare, Aetna and Medicaid."),
            ("How do I book or move an appointment?", "The receptionist takes the name, date of birth, reason and a callback number, and the front desk confirms within one business day."),
            ("Is this an emergency line?", "No. For an emergency, hang up and call 911."),
            ("Where are you?", "410 North Avenue, Suite 2, with parking in front."),
        ],
    },
    "home-services": {
        "name": "Rapid Comfort Heating and Plumbing (demo)",
        "greeting": "Thanks for calling Rapid Comfort. I'm the AI assistant. Tell me what's going on and I'll get a technician on it.",
        "orders": False,
        "hours": (range(0, 6), time(7), time(19)),
        "faq": [
            ("Do you offer emergency service?", "Yes, 24/7 for no heat, no water and leaks. Emergency visits have a $149 trip fee."),
            ("How much is a service call?", "$89 diagnostic fee, credited toward the repair if you go ahead."),
            ("What areas do you cover?", "The whole metro area within 30 miles."),
            ("Do you install new furnaces and water heaters?", "Yes, with free estimates and financing."),
        ],
    },
    "salons": {
        "name": "Lina Beauty Studio (demo)",
        "greeting": "Thank you for calling Lina Beauty Studio. I'm the salon's AI assistant. Would you like to book an appointment?",
        "orders": False,
        "hours": (range(1, 7), time(10), time(20)),
        "faq": [
            ("What services and prices do you have?", "Women's haircut $45, blowout $35, color from $90, threading $12, bridal makeup from $150."),
            ("Do you take walk-ins?", "Yes when a chair is free, but booking is best on weekends."),
            ("Is there a women-only area?", "Yes, a private room is available on request."),
            ("How do I book?", "The receptionist takes your name, service, day and a callback number, and the studio confirms by text."),
        ],
    },
    "masjids": {
        "name": "Al-Noor Community Center (demo)",
        "greeting": "Assalamu alaikum, thank you for calling Al-Noor Community Center. I'm the AI assistant. How can I help?",
        "orders": False,
        "prayer": ("Indianapolis", "United States"),
        "hours": (range(0, 7), time(5), time(22)),
        "faq": [
            ("When is Jumuah?", "First Jumuah at 1:15 PM and second at 2:15 PM, every Friday."),
            ("Do you have weekend school?", "Yes, Quran and Arabic classes every Saturday from 10 AM to 1 PM, ages 5 to 15."),
            ("Can I book the hall for a nikah?", "Yes. The receptionist takes your names, the date and a callback number for the office."),
            ("Is there parking?", "Yes, a large lot behind the building, opened 30 minutes before each prayer."),
        ],
    },
}


def demo_call(job_metadata: str | None) -> tuple[str, str] | None:
    """(industry, language) for a website demo call, or None for anything else."""
    if not job_metadata:
        return None
    try:
        data = json.loads(job_metadata)
    except (ValueError, TypeError):
        return None
    if not isinstance(data, dict) or data.get("mode") != "demo":
        return None
    industry = str(data.get("industry") or "")
    if industry not in DEMOS:
        return None
    language = "ar" if data.get("language") == "ar" else "en"
    return industry, language


def demo_org_id(industry: str) -> str:
    return f"demo-{industry}"


def demo_repository(industry: str, language: str = "en") -> InMemoryRepository:
    """A one-business store for a demo call. Messages and orders taken land here and vanish."""
    d = DEMOS[industry]
    org_id = demo_org_id(industry)
    repo = InMemoryRepository()
    org = repo.org(org_id)
    greeting = d["greeting"]
    if language == "ar":
        greeting = f"أهلًا بك، شكرًا لاتصالك بـ{d['name'].replace(' (demo)', '')}. أنا مساعد ذكاء اصطناعي. كيف أقدر أساعدك؟"
    prayer = d.get("prayer") or ("", "")
    org.configs.append(
        ReceptionistConfig(
            organization_id=org_id,
            organization_name=d["name"].replace(" (demo)", ""),
            timezone=_TZ,
            greeting=greeting,
            languages=("en", "ar"),
            version=1,
            published=True,
            max_call_minutes=DEMO_MINUTES,
            transcripts_enabled=False,
            orders_enabled=bool(d.get("orders")),
            order_instructions=d.get("order_notes", ""),
            prayer_city=prayer[0],
            prayer_country=prayer[1],
            about="This is a demonstration business on the HAJIB.AI website. If asked, say it is a demo.",
            background_sound="office",
        )
    )
    days, opens, closes = d["hours"]
    org.hours += [HoursWindow("main", day, opens, closes) for day in days]
    org.knowledge += [_faq(org_id, i, q, a) for i, (q, a) in enumerate(d["faq"])]
    return repo
