from datetime import date, datetime, time, timezone

from hajib_agent.hours import describe_hours
from hajib_agent.models import HoursWindow, ScheduleException
from hajib_agent.tools import _parse_day

WEEK = [HoursWindow("main", d, time(9), time(17)) for d in range(7)]
NEW_YEAR = ScheduleException("main", date(2027, 1, 1), closed=True, note="New Year's Day")
NOW = datetime(2026, 12, 13, 17, 0, tzinfo=timezone.utc)


def test_a_holiday_three_weeks_away_is_seen_on_the_day_asked():
    out = describe_hours(WEEK, [NEW_YEAR], NOW, "America/Indiana/Indianapolis", "", date(2027, 1, 1))[0]
    assert out["dated_changes_next_two_weeks"] == []  # too far ahead for the two-week list
    asked = out["asked_day"]
    assert asked["date"] == "2027-01-01" and asked["weekday"] == "Friday"
    assert asked["closed_all_day"] is True  # the closure, not the regular Friday hours


def test_no_day_asked_means_no_asked_day():
    out = describe_hours(WEEK, [NEW_YEAR], NOW, "America/Indiana/Indianapolis")[0]
    assert "asked_day" not in out


def test_dates_from_the_model_are_checked():
    assert _parse_day("2027-01-01") == date(2027, 1, 1)
    assert _parse_day("") is None and _parse_day("next friday") is None
