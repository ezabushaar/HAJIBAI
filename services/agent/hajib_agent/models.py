from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, time


@dataclass(frozen=True)
class ReceptionistConfig:
    organization_id: str
    organization_name: str
    timezone: str
    greeting: str
    languages: tuple[str, ...]
    version: int
    published: bool  # drafts are never used on a call
    voice: str = "jacqueline"  # short name, see voices.py
    about: str = ""  # a few sentences the owner wrote about the organization


@dataclass(frozen=True)
class HoursWindow:
    label: str  # e.g. "office", "masjid"
    weekday: int  # Monday = 0
    opens: time
    closes: time


@dataclass(frozen=True)
class ScheduleException:
    label: str
    on: date
    closed: bool
    opens: time | None = None
    closes: time | None = None
    note: str = ""


@dataclass(frozen=True)
class KnowledgeItem:
    id: str
    category: str  # "faq", "schedule", ...
    question: str
    content: str
    approved: bool
    source: str
    updated_at: datetime
    valid_from: date | None = None
    valid_to: date | None = None
    event_type: str | None = None  # for category "schedule", e.g. "jumuah"


@dataclass(frozen=True)
class Contact:
    id: str
    label: str
    phone_e164: str  # restricted: never shown to the model or the caller
    enabled: bool
    approved: bool


@dataclass(frozen=True)
class RoutingRule:
    intent: str
    priority: int
    contact_ids: tuple[str, ...]
    hours_label: str | None  # None means always available (on-call)
    fallback: str = "take_message"


@dataclass
class Message:
    id: str
    organization_id: str
    caller_name: str
    callback: str
    summary: str
    urgency: str
    state: str = "new"


@dataclass(frozen=True)
class TransferAttempt:
    organization_id: str
    contact_id: str
    outcome: str  # real outcome only; see dialer.py


@dataclass
class ToolResult:
    ok: bool
    data: dict = field(default_factory=dict)
    offer_human: bool = False
