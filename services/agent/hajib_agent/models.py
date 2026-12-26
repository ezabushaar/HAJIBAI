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
    transcripts_enabled: bool = False  # keep the words said and a summary on the call record
    silence_seconds: int = 30  # ask "are you still there?" after this much silence, then end the call
    max_call_minutes: int = 15  # a call is wrapped up and ended at this length
    goodbye: str = ""  # said when the receptionist ends a call; empty means a plain goodbye
    after_hours_greeting: str = ""  # used instead of the greeting while closed; empty means no change
    persona: str = "front_desk"  # see personas.py
    speaking_speed: str = "normal"  # slow, normal or fast
    style_examples: str = ""  # the owner's own example lines, used as style only
    webhook_url: str = ""  # https address that receives each call's summary
    live_listen: bool = False  # the owner may listen in and take over; callers hear a monitoring notice
    orders_enabled: bool = False  # the receptionist may take phone orders
    order_instructions: str = ""  # the owner's notes on taking orders (pickup only, lead time, ...)
    prayer_city: str = ""  # for masjids: city used to calculate daily prayer times
    prayer_country: str = ""
    background_sound: str = "off"  # off, office or busy: a quiet room sound under the voice
    ask_reason_first: bool = True  # ask what the call is about before connecting a person
    booking_enabled: bool = False  # the receptionist may book appointments (booking.py)
    booking_services: tuple[str, ...] = ()  # what can be booked, as "Name (30 min, From $50)"
    caller_texts: bool = False  # the receptionist may text the caller the address or an owner's link
    text_links: tuple[str, ...] = ()  # labels of the links it may text, for example "menu"
    text_address: bool = False  # an address to text is set
    recording_enabled: bool = False  # the owner turned call recording on (recording.py)
    hold_sound: str = "music"  # what callers hear during a warm transfer: music, nasheed_1, nasheed_2, silence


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
    greeting: str = ""  # said instead of the usual greeting on this date


@dataclass(frozen=True)
class CallReason:
    title: str
    instructions: str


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
    handles: str = ""  # what calls this person takes, in the owner's words ("new or existing orders")
    is_default: bool = False  # who gets the call when no one's handles match the reason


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
    kind: str = "message"  # "message" or "order"
    line_id: str = ""  # the team member it is for, when the caller asked for someone


@dataclass(frozen=True)
class TransferAttempt:
    organization_id: str
    contact_id: str
    outcome: str  # real outcome only; see dialer.py
    call_id: str = ""  # the call it happened on, when known
    detail: str = ""  # short reason such as "486 Busy Here", never a phone number


@dataclass
class ToolResult:
    ok: bool
    data: dict = field(default_factory=dict)
    offer_human: bool = False
