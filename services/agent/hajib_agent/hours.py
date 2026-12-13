from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from .models import HoursWindow, ScheduleException

WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
LOOKAHEAD_DAYS = 14


@dataclass(frozen=True)
class HoursStatus:
    is_open: bool
    note: str = ""


def _exceptions_for(label: str, exceptions: list[ScheduleException], on: date) -> list[ScheduleException]:
    """Dated exceptions that apply to this schedule on this day.

    An exception with no label covers every schedule the organization has. One that names the
    schedule is more specific, so it is listed first and wins.
    """
    hits = [ex for ex in exceptions if ex.on == on and ex.label in ("", label)]
    return sorted(hits, key=lambda ex: ex.label == "")


def evaluate_hours(
    label: str,
    windows: list[HoursWindow],
    exceptions: list[ScheduleException],
    now_utc: datetime,
    timezone: str,
) -> HoursStatus:
    """Is the named schedule open right now, in the organization's own time zone?

    A dated exception for the label overrides the weekly windows for that day.
    """
    local = now_utc.astimezone(ZoneInfo(timezone))
    today = local.date()
    t = local.time()

    for ex in _exceptions_for(label, exceptions, today):
        if ex.closed:
            return HoursStatus(False, ex.note or "closed today")
        if ex.opens and ex.closes:
            return HoursStatus(ex.opens <= t < ex.closes, ex.note)

    for w in windows:
        if w.label == label and w.weekday == local.weekday():
            if w.opens <= t < w.closes:
                return HoursStatus(True)
    return HoursStatus(False)


def _span(opens: time, closes: time) -> str:
    return f"{opens.strftime('%H:%M')} to {closes.strftime('%H:%M')}"


def _day(label: str, windows: list[HoursWindow], exceptions: list[ScheduleException], on: date) -> dict:
    """The hours for one schedule on one date, as entered. Never infers a time."""
    for ex in _exceptions_for(label, exceptions, on):
        if ex.closed:
            return {"hours": [], "closed_all_day": True, "note": ex.note}
        if ex.opens and ex.closes:
            return {"hours": [_span(ex.opens, ex.closes)], "closed_all_day": False, "note": ex.note}
    spans = sorted((w.opens, w.closes) for w in windows if w.label == label and w.weekday == on.weekday())
    return {"hours": [_span(o, c) for o, c in spans], "closed_all_day": not spans, "note": ""}


def describe_hours(
    windows: list[HoursWindow],
    exceptions: list[ScheduleException],
    now_utc: datetime,
    timezone: str,
    wanted: str = "",
    asked: date | None = None,
) -> list[dict]:
    """Everything the organization entered about its hours, one entry per schedule.

    The voice model reads this instead of guessing: open or closed right now, today, the regular
    week, and dated changes in the next two weeks. `wanted` narrows it to one schedule when the
    caller named one ("kitchen"); if nothing matches, every schedule is returned.
    """
    local = now_utc.astimezone(ZoneInfo(timezone))
    today = local.date()
    labels = sorted({w.label for w in windows})
    want = wanted.strip().lower()
    if want:
        labels = [name for name in labels if want in name.lower() or name.lower() in want] or labels

    out = []
    for label in labels:
        status = evaluate_hours(label, windows, exceptions, now_utc, timezone)
        week = {}
        for weekday, name in enumerate(WEEKDAYS):
            spans = sorted((w.opens, w.closes) for w in windows if w.label == label and w.weekday == weekday)
            week[name] = [_span(o, c) for o, c in spans] or "closed"
        changes = []
        for offset in range(1, LOOKAHEAD_DAYS + 1):
            on = today + timedelta(days=offset)
            if _exceptions_for(label, exceptions, on):
                changes.append({"date": on.isoformat(), "weekday": WEEKDAYS[on.weekday()], **_day(label, windows, exceptions, on)})
        entry = {
            "schedule": label,
            "open_now": status.is_open,
            "today": _day(label, windows, exceptions, today),
            "regular_week": week,
            "dated_changes_next_two_weeks": changes,
        }
        if asked is not None:
            # Any day the caller names, however far ahead: computed here, closures included, so the
            # model never works out dates or holidays itself.
            entry["asked_day"] = {"date": asked.isoformat(), "weekday": WEEKDAYS[asked.weekday()], **_day(label, windows, exceptions, asked)}
        out.append(entry)
    return out
