"""Supabase adapter for TenantRepository, over the PostgREST HTTP API.

Uses the SERVICE ROLE key, which bypasses row level security. That is why EVERY query here adds an
organization_id filter itself, and why the tests assert it for every request. The service key comes
from the environment and is never logged. Status: NOT yet run against the live project (needs the
key and migration 0002); tested against a fake HTTP transport only.
"""
from __future__ import annotations

import logging
import json
import urllib.parse
import urllib.request
from datetime import date, datetime, time, timezone
from typing import Callable

from .models import (
    CallReason,
    Contact,
    HoursWindow,
    KnowledgeItem,
    Message,
    ReceptionistConfig,
    RoutingRule,
    ScheduleException,
    TransferAttempt,
)
from .outbound import OutboundCall, parse_row
from .usage import UsageCheck, parse_usage

logger = logging.getLogger("hajib.repo")

# Subscription states in which calls are still answered. past_due is a grace period while the
# payment provider retries the card.
SERVICE_OK_STATUSES = frozenset({"active", "trialing", "past_due"})

# (method, url, headers, body bytes | None) -> parsed JSON
Transport = Callable[[str, str, dict[str, str], bytes | None], object]


def _urllib_transport(method: str, url: str, headers: dict[str, str], body: bytes | None) -> object:
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=5) as resp:  # short timeout: a call is live
        raw = resp.read()
    return json.loads(raw) if raw else None


def _t(value: str | None) -> time | None:
    return time.fromisoformat(value) if value else None


def _d(value: str | None) -> date | None:
    return date.fromisoformat(value) if value else None


# A safety ceiling, far above any real business, so one tenant can never stall a call by size.
MAX_KNOWLEDGE_ROWS = 20000
_KNOWLEDGE_COLUMNS = "id,category,question,answer,approved,source,updated_at,valid_from,valid_to,event_type"


class SupabaseRepository:
    def __init__(
        self,
        base_url: str,
        service_key: str,
        transport: Transport | None = None,
        on_message_saved: Callable[[], None] | None = None,
    ) -> None:
        if not base_url.startswith("https://"):
            raise ValueError("Supabase URL must be https")
        if service_key.startswith("sb_publishable_"):
            # The publishable key is the public one. With it every read comes back empty, and every
            # caller would hear "this line is not set up" with nothing in the logs to say why.
            raise ValueError("This is the publishable key. The agent needs the secret key (it starts with sb_secret_).")
        self._base = base_url.rstrip("/") + "/rest/v1"
        # Organizations whose trial ended or whose plan lapsed. Their calls are still answered, as
        # message-only calls (the same mode as running out of minutes), so callers are not turned
        # away and the owner finds the messages when they come back.
        self.lapsed_orgs: set[str] = set()
        self.carriers: dict[str, str] = {}  # dialed number -> "twilio" or "telnyx"
        self._headers = {"apikey": service_key, "Content-Type": "application/json"}
        if not service_key.startswith("sb_"):
            # The older service_role key is a token and is also sent as one. The newer secret keys
            # (sb_secret_...) are not tokens and belong in the apikey header only.
            self._headers["Authorization"] = f"Bearer {service_key}"
        self._send = transport or _urllib_transport
        # Wakes the staff notification sender once a message is stored. Optional.
        self._on_message_saved = on_message_saved

    # -- plumbing --------------------------------------------------------------------------
    def _get(self, table: str, organization_id: str, select: str = "*", **filters: str) -> list[dict]:
        if not organization_id:
            raise ValueError("organization_id is required")
        params = {"select": select, "organization_id": f"eq.{organization_id}"}
        params.update({k: f"eq.{v}" for k, v in filters.items()})
        url = f"{self._base}/{table}?{urllib.parse.urlencode(params)}"
        rows = self._send("GET", url, self._headers, None)
        return list(rows or [])  # type: ignore[arg-type]

    def _get_all(self, table: str, organization_id: str, select: str = "*", page: int = 1000, **filters: str) -> list[dict]:
        """Every matching row. The database returns at most 1000 rows per request, so read in pages."""
        if not organization_id:
            raise ValueError("organization_id is required")
        out: list[dict] = []
        while True:
            params = {"select": select, "organization_id": f"eq.{organization_id}", "order": "id", "limit": str(page), "offset": str(len(out))}
            params.update({k: f"eq.{v}" for k, v in filters.items()})
            rows = list(self._send("GET", f"{self._base}/{table}?{urllib.parse.urlencode(params)}", self._headers, None) or [])
            out.extend(rows)
            if len(rows) < page or len(out) >= MAX_KNOWLEDGE_ROWS:
                return out[:MAX_KNOWLEDGE_ROWS]

    def _post(self, table: str, row: dict) -> list[dict]:
        headers = {**self._headers, "Prefer": "return=representation"}
        rows = self._send("POST", f"{self._base}/{table}", headers, json.dumps(row).encode())
        return list(rows or [])  # type: ignore[arg-type]

    def _patch(self, table: str, organization_id: str, row_id: str, changes: dict) -> None:
        if not organization_id or not row_id:
            raise ValueError("organization_id and row id are required")
        params = urllib.parse.urlencode({"id": f"eq.{row_id}", "organization_id": f"eq.{organization_id}"})
        self._send("PATCH", f"{self._base}/{table}?{params}", self._headers, json.dumps(changes).encode())

    def _upsert(self, table: str, row: dict, on_conflict: str) -> None:
        headers = {**self._headers, "Prefer": "resolution=merge-duplicates,return=minimal"}
        url = f"{self._base}/{table}?{urllib.parse.urlencode({'on_conflict': on_conflict})}"
        self._send("POST", url, headers, json.dumps(row).encode())

    # -- truthful status (status.py) -------------------------------------------------------
    def record_status(self, organization_id: str, dialed_e164: str, config_version: int, at: str) -> None:
        if not organization_id:
            raise ValueError("organization_id is required")
        self._upsert(
            "receptionist_status",
            {
                "organization_id": organization_id,
                "last_routed_call_at": at,
                "last_routed_number": dialed_e164,
                "applied_config_version": config_version,
                "applied_at": at,
            },
            "organization_id",
        )

    def heartbeat(self, worker_id: str, agent_version: str, at: str) -> None:
        self._upsert("agent_heartbeats", {"worker_id": worker_id, "last_seen_at": at, "agent_version": agent_version}, "worker_id")

    # -- routing by dialed number (the only query not scoped by organization) --------------
    def find_org_for_number(self, dialed_e164: str) -> str | None:
        params = urllib.parse.urlencode({"select": "organization_id,carrier", "e164": f"eq.{dialed_e164}"})
        rows = self._send("GET", f"{self._base}/phone_numbers?{params}", self._headers, None) or []
        if not rows:
            return None
        org_id = rows[0]["organization_id"]  # type: ignore[index]
        # Which carrier the number is on picks the outbound trunk for transfers (dialer.py).
        self.carriers[dialed_e164] = str(rows[0].get("carrier") or "twilio")  # type: ignore[union-attr]
        orgs = self._send(
            "GET",
            f"{self._base}/organizations?" + urllib.parse.urlencode({"select": "status", "id": f"eq.{org_id}"}),
            self._headers,
            None,
        ) or []
        if not orgs or orgs[0]["status"] != "active":  # type: ignore[index]
            return None
        # Billing gate: staff-run pilot organizations are exempt, everyone else needs a subscription
        # in good standing. No billing row means no service.
        bills = self._get("billing_accounts", str(org_id))
        if not bills:
            return None
        bill = bills[0]
        org = str(org_id)
        if bill.get("plan") == "pilot" or bill.get("status") in SERVICE_OK_STATUSES:
            self.lapsed_orgs.discard(org)
            return org
        if bill.get("plan") == "trial" and self._trial_usable(org, bill):
            self.lapsed_orgs.discard(org)
            return org
        self.lapsed_orgs.add(org)
        return org

    def telnyx_outbound_trunk(self) -> str | None:
        """The LiveKit outbound trunk to Telnyx the site set up (telnyx_setup), or None."""
        if not hasattr(self, "_telnyx_out"):
            try:
                rows = self._send(
                    "GET", f"{self._base}/telnyx_setup?select=livekit_outbound_trunk_id&id=eq.true", self._headers, None
                ) or []
                self._telnyx_out = str(rows[0].get("livekit_outbound_trunk_id") or "") or None if rows else None  # type: ignore[union-attr]
            except Exception:
                logger.warning("could not read the Telnyx outbound trunk", exc_info=True)
                return None
        return self._telnyx_out

    def number_carrier(self, e164: str) -> str:
        """"twilio" or "telnyx" for one of the platform's numbers (Twilio when unknown)."""
        if e164 in self.carriers:
            return self.carriers[e164]
        params = urllib.parse.urlencode({"select": "carrier", "e164": f"eq.{e164}"})
        rows = self._send("GET", f"{self._base}/phone_numbers?{params}", self._headers, None) or []
        carrier = str(rows[0].get("carrier") or "twilio") if rows else "twilio"  # type: ignore[union-attr]
        self.carriers[e164] = carrier
        return carrier

    def _trial_usable(self, org_id: str, bill: dict) -> bool:
        """A free trial answers calls until its end date or its call allowance, whichever comes first."""
        try:
            ends = datetime.fromisoformat(str(bill.get("trial_ends_at")).replace("Z", "+00:00"))
        except ValueError:
            return False
        if ends.tzinfo is None:
            ends = ends.replace(tzinfo=timezone.utc)
        if ends <= datetime.now(timezone.utc):
            return False
        limit = int(bill.get("trial_call_limit") or 0)
        if limit <= 0:
            return False
        # Fetch at most `limit` call ids: enough to know whether the allowance is used up.
        url = f"{self._base}/calls?" + urllib.parse.urlencode(
            {"select": "id", "organization_id": f"eq.{org_id}", "limit": str(limit)}
        )
        used = len(list(self._send("GET", url, self._headers, None) or []))
        return used < limit

    # -- reads -----------------------------------------------------------------------------
    def get_published_config(self, organization_id: str) -> ReceptionistConfig | None:
        rows = self._get("receptionist_configs", organization_id, published="true")
        return self._config(organization_id, rows[0]) if rows else None

    def get_test_config(self, organization_id: str) -> ReceptionistConfig | None:
        """The current settings, approved or not, for a test call from the dashboard."""
        rows = self._get("receptionist_configs", organization_id)
        return self._config(organization_id, rows[0]) if rows and rows[0].get("greeting") else None

    def _config(self, organization_id: str, r: dict) -> ReceptionistConfig:
        return ReceptionistConfig(
            organization_id=organization_id,
            organization_name=r["display_name"],
            timezone=r["timezone"],
            greeting=r["greeting"],
            languages=tuple(r["languages"]),
            version=int(r["version"]),
            published=bool(r.get("published", True)),
            # Read with .get so the agent keeps working against a database from before these existed.
            voice=str(r.get("voice") or "jacqueline"),
            about=str(r.get("about") or ""),
            transcripts_enabled=bool(r.get("transcripts_enabled") or False),
            silence_seconds=int(r.get("silence_seconds") or 30),
            max_call_minutes=int(r.get("max_call_minutes") or 15),
            goodbye=str(r.get("goodbye") or ""),
            after_hours_greeting=str(r.get("after_hours_greeting") or ""),
            persona=str(r.get("persona") or "front_desk"),
            speaking_speed=str(r.get("speaking_speed") or "normal"),
            style_examples=str(r.get("style_examples") or ""),
            webhook_url=str(r.get("webhook_url") or ""),
            live_listen=bool(r.get("live_listen") or False),
            orders_enabled=bool(r.get("orders_enabled") or False),
            order_instructions=str(r.get("order_instructions") or ""),
            prayer_city=str(r.get("prayer_city") or ""),
            ask_reason_first=r.get("ask_reason_first") is not False,
            prayer_country=str(r.get("prayer_country") or ""),
            background_sound=str(r.get("background_sound") or "off"),
            hold_sound=str(r.get("hold_sound") or "music"),
            recording_enabled=bool(r.get("recording_enabled") or False),
            caller_texts=bool(r.get("caller_texts_enabled") or False),
            text_links=tuple(
                str(x.get("label") or "")[:40] for x in (r.get("caller_text_links") or []) if isinstance(x, dict) and x.get("label")
            )[:10],
            text_address=bool(str(r.get("caller_text_address") or "").strip()),
            booking_enabled=bool(r.get("booking_enabled") or False),
            booking_services=self._booking_services(organization_id) if r.get("booking_enabled") else (),
        )

    def _booking_services(self, organization_id: str) -> tuple[str, ...]:
        try:
            rows = self._get("booking_services", organization_id, active="true")
        except Exception:  # noqa: BLE001 - before the migration the table is missing
            logger.exception("could not read booking services")
            return ()
        out = []
        for r in rows[:20]:
            extra = f"{int(r.get('minutes') or 30)} min"
            if r.get("price_note"):
                extra += f", {str(r['price_note'])[:80]}"
            out.append(f"{str(r.get('name') or '')[:80]} ({extra})")
        return tuple(x for x in out if not x.startswith(" ("))

    def hours(self, organization_id: str) -> list[HoursWindow]:
        return [
            HoursWindow(r["label"], int(r["weekday"]), time.fromisoformat(r["opens"]), time.fromisoformat(r["closes"]))
            for r in self._get("hours_windows", organization_id)
        ]

    def exceptions(self, organization_id: str) -> list[ScheduleException]:
        return [
            ScheduleException(
                label=r["label"],
                on=date.fromisoformat(r["on_date"]),
                closed=bool(r["closed"]),
                opens=_t(r.get("opens")),
                closes=_t(r.get("closes")),
                note=r.get("note") or "",
                greeting=r.get("greeting") or "",
            )
            for r in self._get("schedule_exceptions", organization_id)
        ]

    def knowledge(self, organization_id: str) -> list[KnowledgeItem]:
        return [
            KnowledgeItem(
                id=r["id"],
                category=r["category"],
                question=r["question"],
                content=r["answer"],
                approved=bool(r["approved"]),
                source=r["source"],
                updated_at=datetime.fromisoformat(r["updated_at"].replace("Z", "+00:00")),
                valid_from=_d(r.get("valid_from")),
                valid_to=_d(r.get("valid_to")),
                event_type=r.get("event_type"),
            )
            # Only what a call can use: approved entries, and only the columns read above. Unapproved
            # drafts and website pages never leave the database during a call.
            for r in self._get_all("knowledge_items", organization_id, select=_KNOWLEDGE_COLUMNS, approved="true")
        ]

    def contacts(self, organization_id: str) -> list[Contact]:
        return [
            Contact(
                id=r["id"],
                label=r["display_name"],
                phone_e164=r.get("phone_e164") or "",
                enabled=bool(r["active"]),
                approved=bool(r["approved"]),
                handles=" ".join(str(r.get("handles") or "").split())[:200],
                is_default=bool(r.get("is_default") or False),
            )
            for r in self._get("contacts", organization_id)
        ]

    def rules(self, organization_id: str) -> list[RoutingRule]:
        return [
            RoutingRule(
                intent=r["intent"],
                priority=int(r["priority"]),
                contact_ids=tuple(r["contact_ids"]),
                hours_label=r.get("hours_label"),
                fallback=r["fallback"],
            )
            for r in self._get("routing_rules", organization_id)
        ]

    # -- writes ----------------------------------------------------------------------------
    def save_message(self, message: Message) -> str:
        if not message.organization_id:
            raise ValueError("organization_id is required")
        is_email = "@" in message.callback
        row = {
            "organization_id": message.organization_id,
            "caller_name": message.caller_name,
            "callback_email": message.callback if is_email else None,
            "callback_phone": None if is_email else message.callback,
            "body": message.summary,
            "urgency": message.urgency,
            "status": message.state,
        }
        if message.kind != "message":
            row["kind"] = message.kind
        if message.line_id:
            row["line_id"] = message.line_id  # a message for one person (migration 0033)
        created = self._post("messages", row)
        message.id = str(created[0]["id"]) if created else message.id
        if self._on_message_saved is not None:
            try:
                self._on_message_saved()
            except Exception:  # the message is saved; a missed wake-up is caught by the schedule
                pass
        return message.id

    def messages(self, organization_id: str) -> list[Message]:
        return [
            Message(
                id=r["id"],
                organization_id=organization_id,
                caller_name=r.get("caller_name") or "",
                callback=r.get("callback_email") or r.get("callback_phone") or "",
                summary=r["body"],
                urgency=r["urgency"],
                state=r["status"],
            )
            for r in self._get("messages", organization_id)
        ]

    def record_transfer_attempt(self, attempt: TransferAttempt) -> None:
        if not attempt.organization_id:
            raise ValueError("organization_id is required")
        row = {"organization_id": attempt.organization_id, "contact_id": attempt.contact_id, "status": attempt.outcome}
        if attempt.call_id:
            row["call_id"] = attempt.call_id
        if not attempt.detail:
            self._post("transfer_attempts", row)
            return
        try:
            self._post("transfer_attempts", {**row, "detail": attempt.detail[:80]})
        except Exception:
            # A database from before migration 0023 has no detail column. The outcome still counts.
            self._post("transfer_attempts", row)

    def transfer_attempts(self, organization_id: str) -> list[TransferAttempt]:
        return [
            TransferAttempt(
                organization_id,
                str(r["contact_id"] or ""),
                r["status"],
                call_id=str(r.get("call_id") or ""),
                detail=str(r.get("detail") or ""),
            )
            for r in self._get("transfer_attempts", organization_id)
        ]

    def record_gap(self, organization_id: str, question: str) -> None:
        """A question that found no approved answer. The database counts repeats and caps the list."""
        if not organization_id:
            raise ValueError("organization_id is required")
        self._send(
            "POST",
            f"{self._base}/rpc/record_knowledge_gap",
            self._headers,
            json.dumps({"p_org": organization_id, "p_question": question[:200]}).encode(),
        )

    # -- team lines (migration 0033). Each fails soft before the migration: no lines, no rings. ----
    def team_lines(self, organization_id: str) -> list:
        from .team import parse_line

        try:
            return [parse_line(r) for r in self._get("team_lines", organization_id)]
        except Exception:  # noqa: BLE001 - before 0033 there is no table
            return []

    def last_line_for_caller(self, organization_id: str, caller_e164: str | None) -> str:
        if not caller_e164:
            return ""
        try:
            rows = self._get("callers", organization_id, e164=caller_e164)
        except Exception:  # noqa: BLE001
            return ""
        return str(rows[0].get("last_line_id") or "") if rows else ""

    def remember_caller_line(self, organization_id: str, caller_e164: str | None, line_id: str) -> None:
        if not caller_e164 or not line_id:
            return
        params = urllib.parse.urlencode({"organization_id": f"eq.{organization_id}", "e164": f"eq.{caller_e164[:32]}"})
        self._send("PATCH", f"{self._base}/callers?{params}", self._headers, json.dumps({"last_line_id": line_id}).encode())

    def start_ring(self, organization_id: str, line_id: str, room: str, label: str, caller_e164: str | None, seconds: int) -> str:
        from datetime import datetime, timedelta, timezone

        row = {
            "organization_id": organization_id,
            "line_id": line_id,
            "room": room[:100],
            "kind": "inbound",
            "from_label": label[:80],
            "expires_at": (datetime.now(timezone.utc) + timedelta(seconds=seconds)).isoformat(),
        }
        if caller_e164:
            row["from_e164"] = caller_e164[:32]
        created = self._post("rings", row)
        return str(created[0]["id"]) if created else ""

    def finish_ring(self, organization_id: str, ring_id: str, status: str, via: str | None) -> None:
        params = urllib.parse.urlencode({"id": f"eq.{ring_id}", "organization_id": f"eq.{organization_id}", "status": "eq.ringing"})
        body = {"status": status, **({"answered_via": via} if via else {})}
        self._send("PATCH", f"{self._base}/rings?{params}", self._headers, json.dumps(body).encode())

    def set_call_line(self, organization_id: str, call_id: str, line_id: str) -> None:
        if call_id and line_id:
            self._patch("calls", organization_id, call_id, {"line_id": line_id})

    def ring_seconds(self, organization_id: str) -> int:
        try:
            rows = self._get("phone_settings", organization_id)
        except Exception:  # noqa: BLE001
            return 25
        return int(rows[0].get("ring_seconds") or 25) if rows else 25

    def record_call(
        self,
        organization_id: str,
        room_name: str,
        dialed_e164: str | None,
        language: str | None = None,
        caller_e164: str | None = None,
        direction: str = "inbound",
    ) -> str:
        row = {"organization_id": organization_id, "room_name": room_name, "dialed_e164": dialed_e164, "language": language}
        if caller_e164:
            row["caller_e164"] = caller_e164[:32]
        if direction == "outbound":
            # Only sent for outbound calls, so inbound calls keep working on a database before 0025.
            row["direction"] = "outbound"
        created = self._post("calls", row)
        return str(created[0]["id"]) if created else ""

    # -- outbound AI calls (migration 0025) -------------------------------------------------
    def outbound_call(self, organization_id: str, outbound_id: str) -> OutboundCall | None:
        """One outbound row, read by its id AND the organization, so another organization's row is never found."""
        if not outbound_id:
            raise ValueError("outbound id is required")
        rows = self._get("outbound_calls", organization_id, id=outbound_id)
        return parse_row(rows[0]) if rows else None

    def update_outbound(self, organization_id: str, outbound_id: str, changes: dict) -> None:
        allowed = {"status", "detail", "call_id", "answered_at", "ended_at", "duration_seconds"}
        self._patch("outbound_calls", organization_id, outbound_id, {k: v for k, v in changes.items() if k in allowed})

    def opt_out(self, organization_id: str, outbound_id: str) -> bool:
        """The person asked not to be called: their number goes on this organization's blocked list.

        The database function takes the number from the outbound row itself and checks it belongs
        to this organization; nothing said on the call is used.
        """
        if not organization_id or not outbound_id:
            raise ValueError("organization_id and outbound id are required")
        out = self._send(
            "POST",
            f"{self._base}/rpc/outbound_opt_out",
            self._headers,
            json.dumps({"p_org": organization_id, "p_outbound": outbound_id}).encode(),
        )
        return out is True

    def usage_check(self, organization_id: str) -> UsageCheck:
        """Minutes used this period against the allowance, worked out by the database for one organization."""
        if not organization_id:
            raise ValueError("organization_id is required")
        rows = self._send(
            "POST", f"{self._base}/rpc/usage_check", self._headers, json.dumps({"p_org": organization_id}).encode()
        )
        return parse_usage(rows)

    def is_blocked(self, organization_id: str, caller_e164: str | None) -> bool:
        if not caller_e164:
            return False
        return bool(self._get("blocked_numbers", organization_id, e164=caller_e164))

    def call_reasons(self, organization_id: str) -> list[CallReason]:
        rows = sorted(self._get("call_reasons", organization_id), key=lambda r: (int(r.get("position") or 0), str(r.get("title"))))
        return [CallReason(str(r["title"]), str(r["instructions"])) for r in rows]

    def caller_name(self, organization_id: str, caller_e164: str | None) -> str:
        if not caller_e164:
            return ""
        rows = self._get("callers", organization_id, e164=caller_e164)
        return str(rows[0].get("name") or "") if rows else ""

    def record_caller(self, organization_id: str, caller_e164: str | None, name: str = "") -> None:
        if not organization_id or not caller_e164:
            return
        self._send(
            "POST",
            f"{self._base}/rpc/record_caller",
            self._headers,
            json.dumps({"p_org": organization_id, "p_e164": caller_e164[:32], "p_name": (name or "")[:120]}).encode(),
        )

    def save_call_details(
        self,
        organization_id: str,
        call_id: str,
        transcript: list[dict] | None,
        summary: str | None,
        ended_reason: str,
        tags: list[str] | None = None,
    ) -> None:
        patch: dict = {"ended_reason": ended_reason[:40]}
        if tags:
            patch["tags"] = tags
        if transcript is not None:
            patch["transcript"] = transcript
        if summary:
            patch["summary"] = summary[:2000]
        self._patch("calls", organization_id, call_id, patch)

    def save_call_progress(self, organization_id: str, call_id: str, transcript: list[dict], summary: str) -> None:
        """During the call: the words so far and the running summary."""
        self._patch("calls", organization_id, call_id, {"transcript": transcript, "summary": summary[:2000]})

    def flag_call_review(self, organization_id: str, call_id: str, reason: str) -> None:
        """Mark the call for the owner to check, with a short reason."""
        if reason.strip():
            self._patch("calls", organization_id, call_id, {"review_reason": reason.strip()[:300]})

    def set_recording(self, organization_id: str, call_id: str, path: str) -> None:
        self._patch("calls", organization_id, call_id, {"recording_path": path[:300]})

    def finish_call(
        self, organization_id: str, call_id: str, duration_seconds: int, outcome: str, details: dict | None = None
    ) -> None:
        patch: dict = {
            "ended_at": datetime.now(timezone.utc).isoformat(),
            "duration_seconds": max(0, int(duration_seconds)),
            "outcome": outcome,
        }
        if details:
            if details.get("ended_reason"):
                patch["ended_reason"] = str(details["ended_reason"])[:40]
            if details.get("tags"):
                patch["tags"] = list(details["tags"])
            if details.get("transcript") is not None:
                patch["transcript"] = details["transcript"]
            if details.get("summary"):
                patch["summary"] = str(details["summary"])[:2000]
        self._patch("calls", organization_id, call_id, patch)
