from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from zoneinfo import ZoneInfo

from .models import HoursWindow, ScheduleException


@dataclass(frozen=True)
class HoursStatus:
    is_open: bool
    note: str = ""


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

    for ex in exceptions:
        if ex.label == label and ex.on == today:
            if ex.closed:
                return HoursStatus(False, ex.note or "closed today")
            if ex.opens and ex.closes:
                return HoursStatus(ex.opens <= t < ex.closes, ex.note)

    for w in windows:
        if w.label == label and w.weekday == local.weekday():
            if w.opens <= t < w.closes:
                return HoursStatus(True)
    return HoursStatus(False)
