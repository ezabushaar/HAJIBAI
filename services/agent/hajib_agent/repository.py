"""Tenant-scoped data access.

Every method takes an organization_id and filters on it. The in-memory implementation is a
labeled fixture store for tests and demo mode. A Supabase adapter (Day 2) must satisfy the same
Protocol and be covered by the same two-tenant tests.
"""
from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from typing import Protocol

from .models import (
    Contact,
    HoursWindow,
    KnowledgeItem,
    Message,
    ReceptionistConfig,
    RoutingRule,
    ScheduleException,
    Service,
    TransferAttempt,
)


class TenantRepository(Protocol):
    def find_org_for_number(self, dialed_e164: str) -> str | None: ...
    def get_published_config(self, organization_id: str) -> ReceptionistConfig | None: ...
    def hours(self, organization_id: str) -> list[HoursWindow]: ...
    def exceptions(self, organization_id: str) -> list[ScheduleException]: ...
    def knowledge(self, organization_id: str) -> list[KnowledgeItem]: ...
    def contacts(self, organization_id: str) -> list[Contact]: ...
    def rules(self, organization_id: str) -> list[RoutingRule]: ...
    def save_message(self, message: Message) -> str: ...
    def messages(self, organization_id: str) -> list[Message]: ...
    def record_transfer_attempt(self, attempt: TransferAttempt) -> None: ...
    def transfer_attempts(self, organization_id: str) -> list[TransferAttempt]: ...
    def record_gap(self, organization_id: str, question: str) -> None: ...


@dataclass
class _Org:
    configs: list[ReceptionistConfig] = field(default_factory=list)
    hours: list[HoursWindow] = field(default_factory=list)
    exceptions: list[ScheduleException] = field(default_factory=list)
    knowledge: list[KnowledgeItem] = field(default_factory=list)
    contacts: list[Contact] = field(default_factory=list)
    rules: list[RoutingRule] = field(default_factory=list)
    messages: list[Message] = field(default_factory=list)
    attempts: list[TransferAttempt] = field(default_factory=list)
    gaps: list[str] = field(default_factory=list)
    services: list[Service] = field(default_factory=list)


class InMemoryRepository:
    """FIXTURE STORE: not a production data source."""

    def __init__(self) -> None:
        self._orgs: dict[str, _Org] = {}
        self._routes: dict[str, tuple[str, bool]] = {}  # number -> (org id, enabled)

    def org(self, organization_id: str) -> _Org:
        return self._orgs.setdefault(organization_id, _Org())

    def add_route(self, dialed_e164: str, organization_id: str, enabled: bool = True) -> None:
        self._routes[dialed_e164] = (organization_id, enabled)

    def find_org_for_number(self, dialed_e164: str) -> str | None:
        route = self._routes.get(dialed_e164)
        if route is None or not route[1]:
            return None
        return route[0]

    def get_published_config(self, organization_id: str) -> ReceptionistConfig | None:
        published = [c for c in self.org(organization_id).configs if c.published]
        return max(published, key=lambda c: c.version) if published else None

    def hours(self, organization_id: str) -> list[HoursWindow]:
        return list(self.org(organization_id).hours)

    def exceptions(self, organization_id: str) -> list[ScheduleException]:
        return list(self.org(organization_id).exceptions)

    def knowledge(self, organization_id: str) -> list[KnowledgeItem]:
        return list(self.org(organization_id).knowledge)

    def contacts(self, organization_id: str) -> list[Contact]:
        return list(self.org(organization_id).contacts)

    def rules(self, organization_id: str) -> list[RoutingRule]:
        return list(self.org(organization_id).rules)

    def save_message(self, message: Message) -> str:
        message.id = message.id or str(uuid.uuid4())
        self.org(message.organization_id).messages.append(message)
        return message.id

    def messages(self, organization_id: str) -> list[Message]:
        return list(self.org(organization_id).messages)

    def record_transfer_attempt(self, attempt: TransferAttempt) -> None:
        self.org(attempt.organization_id).attempts.append(attempt)

    def transfer_attempts(self, organization_id: str) -> list[TransferAttempt]:
        return list(self.org(organization_id).attempts)

    def record_gap(self, organization_id: str, question: str) -> None:
        self.org(organization_id).gaps.append(question)

    def gaps(self, organization_id: str) -> list[str]:
        return list(self.org(organization_id).gaps)

    def services(self, organization_id: str) -> list[Service]:
        return list(self.org(organization_id).services)
