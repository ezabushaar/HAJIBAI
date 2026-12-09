"""Team lines: put a caller through to a person by extension or name, and ring them.

A line rings in the person's browser (the website shows "incoming call" and they press Answer)
and/or on their cell phone, at the same time. Whoever picks up first gets the caller; the other ring
stops. Nothing here decides who may be reached: only lines the business set up, enabled and open
to transfers, are offered (see supabase/migrations/0033_phone_system.sql).

The browser answers through the website, which gives it a pass with an identity that starts with
"line-". The receptionist sees that person join the room and steps out.
"""
from __future__ import annotations

import asyncio
import logging
import re
import unicodedata
from dataclasses import dataclass
from typing import Awaitable, Callable

from .dialer import DialResult

logger = logging.getLogger("hajib.team")

DEFAULT_RING_SECONDS = 25


@dataclass(frozen=True)
class TeamLine:
    id: str
    extension: str
    name: str
    direct_e164: str | None = None
    cell_e164: str | None = None
    ring_browser: bool = True
    ring_cell: bool = False
    take_calls: bool = True
    enabled: bool = True

    @property
    def reachable(self) -> bool:
        return self.enabled and (self.ring_browser or bool(self.ring_cell and self.cell_e164))


def parse_line(r: dict) -> TeamLine:
    return TeamLine(
        id=str(r["id"]),
        extension=str(r.get("extension") or ""),
        name=" ".join(str(r.get("display_name") or "").split())[:60],
        direct_e164=r.get("direct_e164") or None,
        cell_e164=r.get("cell_e164") or None,
        ring_browser=bool(r.get("ring_browser", True)),
        ring_cell=bool(r.get("ring_cell", False)),
        take_calls=bool(r.get("take_calls", True)),
        enabled=bool(r.get("enabled", True)),
    )


def _fold(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).casefold()
    return "".join(ch for ch in text if not unicodedata.combining(ch))


_ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")


def find_line(lines: list[TeamLine], who: str) -> TeamLine | None:
    """The line a caller asked for: an extension ("101", "one oh one" arrives as digits) or a name.

    Only lines open to the receptionist. A name matches the full name or any word of it, and only
    when exactly one person matches, so "Ahmed" never picks one of two Ahmeds at random.
    """
    open_lines = [l for l in lines if l.enabled and l.take_calls]
    digits = re.sub(r"\D", "", who.translate(_ARABIC_DIGITS))
    if digits:
        return next((l for l in open_lines if l.extension == digits), None)
    want = _fold(" ".join(who.split()))
    if len(want) < 2:
        return None
    exact = [l for l in open_lines if _fold(l.name) == want]
    if len(exact) == 1:
        return exact[0]
    partial = [l for l in open_lines if want in _fold(l.name).split() or _fold(l.name).startswith(want)]
    return partial[0] if len(partial) == 1 else None


def directory(lines: list[TeamLine]) -> list[dict]:
    """What the receptionist may tell a caller: names and extensions, never a phone number."""
    return [{"name": l.name, "extension": l.extension} for l in lines if l.enabled and l.take_calls]


def line_for_direct_number(lines: list[TeamLine], dialed: str | None) -> TeamLine | None:
    if not dialed:
        return None
    return next((l for l in lines if l.enabled and l.direct_e164 == dialed), None)


async def ring_line(
    line: TeamLine,
    *,
    ring_seconds: int,
    start_ring: Callable[[], str | None],
    finish_ring: Callable[[str, str, str | None], None],
    person_joined: Callable[[float], Awaitable[bool]],
    dial_cell: Callable[[str], Awaitable[DialResult]] | None,
    drop_cell: Callable[[], Awaitable[None]],
) -> str:
    """Ring a line in the browser and on the cell at once. Returns "browser", "cell" or "no_answer".

    The ring row is written before the cell is dialed, and every database step is best effort: a
    database problem can cost the browser ring, never the call.
    """
    ring_id: str | None = None
    if line.ring_browser:
        try:
            ring_id = start_ring()
        except Exception:  # noqa: BLE001
            logger.exception("could not ring the browser")
    tasks: dict[str, asyncio.Task] = {}
    if ring_id:
        tasks["browser"] = asyncio.ensure_future(person_joined(float(ring_seconds)))
    if line.ring_cell and line.cell_e164 and dial_cell is not None:
        tasks["cell"] = asyncio.ensure_future(dial_cell(line.cell_e164))
    if not tasks:
        return "no_answer"

    winner = "no_answer"
    pending = set(tasks.values())
    try:
        while pending and winner == "no_answer":
            done, pending = await asyncio.wait(pending, timeout=ring_seconds + 5, return_when=asyncio.FIRST_COMPLETED)
            if not done:
                break
            for t in done:
                which = next(k for k, v in tasks.items() if v is t)
                try:
                    result = t.result()
                except Exception:  # noqa: BLE001
                    logger.exception("a ring failed")
                    continue
                if which == "browser" and result is True:
                    winner = "browser"
                elif which == "cell" and isinstance(result, DialResult) and result.outcome == "connected":
                    winner = "cell"
    finally:
        for t in pending:
            t.cancel()
        # The cell was still ringing when the browser answered: stop it.
        cell = tasks.get("cell")
        if winner == "browser" and cell is not None and cell in pending:
            try:
                await drop_cell()
            except Exception:  # noqa: BLE001
                logger.exception("could not stop the cell ring")
        if ring_id:
            try:
                if winner == "cell":
                    finish_ring(ring_id, "answered", "cell")
                elif winner == "no_answer":
                    finish_ring(ring_id, "missed", None)
            except Exception:  # noqa: BLE001
                logger.exception("could not close the ring")
    return winner
