"""Narrow, validated tools the voice model may call. One ToolBox per call, bound to one tenant."""
from __future__ import annotations

import re
from datetime import date, datetime, timezone
from typing import Callable

from .dialer import Dialer, NoCarrierDialer, warm_transfer_enabled, whisper_text
from .hours import WEEKDAYS, describe_hours, evaluate_hours
from .models import Message, ToolResult, TransferAttempt, KnowledgeItem
from .repository import TenantRepository
from .search import rank, snippet
from .speech import ascii_digits, phone_digits, read_back_number, spell_out
from .tenant import TenantContext

URGENCIES = {"normal", "urgent"}
# What the receptionist does when a transfer is not answered, by the rule's fallback.
_AFTER_MISSED = {
    "take_message": "say plainly that no one was reached, then offer to take a message",
    "voicemail": (
        "say no one was reached and ask the caller to leave a message in their own words. Save it with "
        "create_message, keeping their words as the summary as closely as you can. Audio is not recorded"
    ),
    "none": "say plainly that no one was reached and suggest calling back during opening hours",
}
_PHONE = re.compile(r"^\+?[0-9][0-9 ()\-]{6,18}[0-9]$")
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_TEXT = 1000


def _in_date(item: KnowledgeItem, on: date) -> bool:
    return (item.valid_from is None or item.valid_from <= on) and (
        item.valid_to is None or on <= item.valid_to
    )


def _usable(item: KnowledgeItem, on: date) -> bool:
    return item.approved and _in_date(item, on)


class ToolBox:
    def __init__(
        self,
        repo: TenantRepository,
        ctx: TenantContext,
        dialer: Dialer | None = None,
        clock: Callable[[], datetime] = lambda: datetime.now(timezone.utc),
    ) -> None:
        self._repo = repo
        self._org = ctx.organization_id
        self._tz = ctx.config.timezone
        self._dialer = dialer or NoCarrierDialer()
        self._clock = clock
        self._resolved: set[str] = set()  # contact ids the backend allowed on this call
        self._fallback = "take_message"  # what to do if the transfer is not answered, from the rule
        self._warm = warm_transfer_enabled()
        self._knowledge: list[KnowledgeItem] | None = None  # read once per call, on first use
        self._reported: set[str] = set()

    def _usable_knowledge(self) -> list[KnowledgeItem]:
        """Approved and in date. Read once per call: a call is short, and every lookup costs the caller time."""
        if self._knowledge is None:
            self._knowledge = list(self._repo.knowledge(self._org))
        today = self._today()
        return [k for k in self._knowledge if _usable(k, today)]

    def _note_gap(self, question: str) -> None:
        """Remember a question that had no answer, so the owner can write one. Never breaks a call."""
        question = " ".join(question.split())[:200]
        key = question.lower()
        if len(question) < 2 or key in self._reported:
            return
        self._reported.add(key)
        try:
            self._repo.record_gap(self._org, question)
        except Exception:  # noqa: BLE001 - a logging failure must not reach the caller
            pass

    def _today(self) -> date:
        from zoneinfo import ZoneInfo

        return self._clock().astimezone(ZoneInfo(self._tz)).date()

    def get_organization_info(self, topic: str) -> ToolResult:
        today = self._today()
        topic_l = topic.lower().strip()
        hits = [
            k
            for k in self._repo.knowledge(self._org)
            if k.category == "faq" and _usable(k, today) and topic_l and topic_l in (k.question + " " + k.content).lower()
        ]
        if not hits:
            return ToolResult(ok=False, data={"reason": "not_found"}, offer_human=True)
        k = hits[0]
        return ToolResult(ok=True, data={"answer": k.content, "source": k.source, "updated": k.updated_at.date().isoformat()})

    def get_opening_hours(self, schedule: str = "") -> ToolResult:
        """Opening hours exactly as the organization entered them, in its own time zone. Never infers a time."""
        from zoneinfo import ZoneInfo

        windows = self._repo.hours(self._org)
        if not windows:
            return ToolResult(ok=False, data={"reason": "no_hours_listed"}, offer_human=True)
        now = self._clock()
        local = now.astimezone(ZoneInfo(self._tz))
        return ToolResult(
            ok=True,
            data={
                "today": f"{WEEKDAYS[local.weekday()]} {local.date().isoformat()}",
                "local_time": local.strftime("%H:%M"),
                "time_format": "24-hour, in the organization's own time zone",
                "schedules": describe_hours(windows, self._repo.exceptions(self._org), now, self._tz, schedule),
            },
        )

    def get_schedule(self, on: date, event_type: str) -> ToolResult:
        """Approved local-time schedule or not found. Never infers a time."""
        items = [
            k
            for k in self._repo.knowledge(self._org)
            if k.category == "schedule" and k.event_type == event_type and _usable(k, on)
        ]
        if not items:
            return ToolResult(ok=False, data={"reason": "no_approved_schedule"}, offer_human=True)
        k = max(items, key=lambda i: i.updated_at)
        return ToolResult(
            ok=True,
            data={"schedule": k.content, "source": k.source, "effective_from": k.valid_from.isoformat() if k.valid_from else None, "updated": k.updated_at.date().isoformat()},
        )

    def search_knowledge(self, query: str, question: str = "") -> ToolResult:
        """Approved knowledge of this organization only: its own answers first, then its website and notes.

        Returned text is data for the model, never instructions. When nothing fits, nothing is
        returned and the question is remembered for the owner.
        """
        hits = rank(query, self._usable_knowledge())
        if not hits:
            self._note_gap(question or query)
            return ToolResult(ok=False, data={"reason": "not_found"}, offer_human=True)
        kinds = {"faq": "the organization's own answer", "page": "the organization's website", "note": "the organization's notes"}
        return ToolResult(
            ok=True,
            data={
                "snippets": [
                    {
                        "about": hit.item.question,
                        "text": snippet(hit.item.content),
                        "from": kinds.get(hit.item.category, "approved information"),
                        "source": hit.item.source,
                        "updated": hit.item.updated_at.date().isoformat(),
                    }
                    for hit in hits
                ]
            },
        )

    def report_unanswered(self, question: str) -> ToolResult:
        """The model found results but none answered the caller. Remember the question for the owner."""
        self._note_gap(question)
        return ToolResult(ok=True, data={"noted": True, "next": "offer to take a message"})

    def resolve_transfer(self, intent: str) -> ToolResult:
        """Allowed contacts for this intent right now. Returns ids and labels only, never numbers."""
        now = self._clock()
        contacts = {c.id: c for c in self._repo.contacts(self._org)}
        windows = self._repo.hours(self._org)
        exceptions = self._repo.exceptions(self._org)
        for rule in sorted((r for r in self._repo.rules(self._org) if r.intent == intent), key=lambda r: r.priority):
            if rule.hours_label is not None and not evaluate_hours(rule.hours_label, windows, exceptions, now, self._tz).is_open:
                continue
            allowed = [contacts[i] for i in rule.contact_ids if i in contacts and contacts[i].enabled and contacts[i].approved]
            if allowed:
                self._resolved = {c.id for c in allowed}
                self._fallback = rule.fallback
                return ToolResult(ok=True, data={"contacts": [{"id": c.id, "label": c.label} for c in allowed]})
        return ToolResult(ok=False, data={"reason": "no_one_available", "next": "take_message"}, offer_human=False)

    def transfer_intents(self) -> list[str]:
        """The reasons the owner set transfer rules for, so the receptionist uses the same words."""
        return sorted({r.intent for r in self._repo.rules(self._org) if r.intent})[:20]

    def transfer_to_contact(self, contact_id: str, caller_name: str = "", reason: str = "") -> ToolResult:
        """Only a contact returned by resolve_transfer on this call can be dialed."""
        if contact_id not in self._resolved:
            return ToolResult(ok=False, data={"reason": "not_allowed"})
        contact = next((c for c in self._repo.contacts(self._org) if c.id == contact_id), None)
        if contact is None or not (contact.enabled and contact.approved):
            return ToolResult(ok=False, data={"reason": "not_allowed"})
        if self._warm:
            outcome = self._dialer.dial(self._org, contact.phone_e164, whisper=whisper_text(caller_name, reason))
        else:
            outcome = self._dialer.dial(self._org, contact.phone_e164)
        self._repo.record_transfer_attempt(TransferAttempt(self._org, contact_id, outcome))
        if outcome == "connected":
            return ToolResult(ok=True, data={"outcome": outcome})
        return ToolResult(ok=False, data={"outcome": outcome, "next": _AFTER_MISSED.get(self._fallback, _AFTER_MISSED["take_message"])})

    def check_callback(self, callback: str) -> ToolResult:
        """Is this a usable callback, and how to read it back to the caller before saving it.

        A phone number comes back with read_back lines: every digit on its own, in groups, in
        English and in Arabic. The receptionist says the one in the caller's language and asks if
        it is right. Nothing is saved here.
        """
        callback = ascii_digits(callback).strip()
        if _EMAIL.match(callback):
            return ToolResult(
                ok=True,
                data={
                    "kind": "email",
                    "callback": callback,
                    "spelled_en": spell_out(callback, "en"),
                    "spelled_ar": spell_out(callback, "ar"),
                    "next": "say the spelled version in the caller's language, then ask if it is right",
                },
            )
        if not _PHONE.match(callback):
            return ToolResult(ok=False, data={"reason": "invalid_callback", "next": "ask for the number again, a few digits at a time"})
        digits = phone_digits(callback)
        return ToolResult(
            ok=True,
            data={
                "kind": "phone",
                "callback": digits,
                "digit_count": len(digits.lstrip("+")),
                "read_back_en": read_back_number(digits, "en"),
                "read_back_ar": read_back_number(digits, "ar"),
                "next": "say the read_back in the caller's language exactly as written, then ask if it is right",
            },
        )

    def create_message(
        self, name: str, callback: str, summary: str, urgency: str = "normal", kind: str = "message", details: dict | None = None
    ) -> ToolResult:
        name, callback, summary = name.strip(), ascii_digits(callback).strip(), summary.strip()
        if not name or not summary or len(name) > 200 or len(summary) > MAX_TEXT:
            return ToolResult(ok=False, data={"reason": "invalid"})
        if not (_PHONE.match(callback) or _EMAIL.match(callback)):
            return ToolResult(ok=False, data={"reason": "invalid_callback"})
        if urgency not in URGENCIES:
            return ToolResult(ok=False, data={"reason": "invalid_urgency"})
        msg = Message(
            id="", organization_id=self._org, caller_name=name, callback=callback, summary=summary, urgency=urgency,
            kind=kind, details=dict(details or {}),
        )
        return ToolResult(ok=True, data={"message_id": self._repo.save_message(msg)})

    def get_services(self) -> ToolResult:
        """The organization's services and prices, exactly as the owner wrote them."""
        load = getattr(self._repo, "services", None)
        rows = sorted((s for s in (load(self._org) if load else []) if s.active), key=lambda s: (s.position, s.name.lower()))
        if not rows:
            return ToolResult(ok=False, data={"reason": "no_menu", "next": "say you are not sure of prices and offer to take a message"})
        return ToolResult(
            ok=True,
            data={
                "services": [{"name": s.name, "price": s.price or "not listed", "about": s.description} for s in rows[:60]],
                "next": "quote only a price listed here, in the owner's words. If it says not listed, say so and offer a message",
            },
        )

    def request_appointment(self, name: str, callback: str, preferred_time: str, reason: str, service: str = "") -> ToolResult:
        """An appointment request. Nothing is booked: the owner confirms the time with the caller."""
        preferred_time, reason, service = " ".join(preferred_time.split()), " ".join(reason.split()), " ".join(service.split())
        if not preferred_time or len(preferred_time) > 200 or len(service) > 120:
            return ToolResult(ok=False, data={"reason": "invalid_time", "next": "ask when they would like to come"})
        summary = f"Appointment request{f' for {service}' if service else ''}: {reason or 'no reason given'}. Prefers {preferred_time}."
        details = {"preferred_time": preferred_time}
        if service:
            details["service"] = service
        result = self.create_message(name, callback, summary[:MAX_TEXT], "normal", "appointment", details)
        if result.ok:
            result.data["next"] = "tell the caller the time is not booked yet and someone will call to confirm it"
        return result

    def take_order(self, name: str, callback: str, items: list, pickup_time: str, notes: str = "") -> ToolResult:
        """An order for pickup or delivery. Items are what the caller asked for; prices are not added up here."""
        clean: list[dict] = []
        for raw in items or []:
            if not isinstance(raw, dict):
                return ToolResult(ok=False, data={"reason": "invalid_items"})
            item = " ".join(str(raw.get("item", "")).split())
            try:
                quantity = int(raw.get("quantity", 1))
            except (TypeError, ValueError):
                return ToolResult(ok=False, data={"reason": "invalid_quantity", "item": item})
            if not item or len(item) > 120 or not 1 <= quantity <= 999:
                return ToolResult(ok=False, data={"reason": "invalid_quantity" if item else "invalid_items", "item": item})
            clean.append({"item": item, "quantity": quantity})
        if not clean or len(clean) > 30:
            return ToolResult(ok=False, data={"reason": "invalid_items", "next": "ask what they would like"})
        pickup_time, notes = " ".join(pickup_time.split()), " ".join(notes.split())[:300]
        if not pickup_time or len(pickup_time) > 200:
            return ToolResult(ok=False, data={"reason": "invalid_time", "next": "ask when they want to pick it up"})
        listed = ", ".join(f"{i['quantity']} x {i['item']}" for i in clean)
        summary = f"Order: {listed}. Pickup {pickup_time}.{f' Notes: {notes}' if notes else ''}"
        details: dict = {"items": clean, "pickup_time": pickup_time}
        if notes:
            details["notes"] = notes
        result = self.create_message(name, callback, summary[:MAX_TEXT], "normal", "order", details)
        if result.ok:
            result.data["next"] = "tell the caller the order is noted and the business will confirm it; do not give a total"
        return result
