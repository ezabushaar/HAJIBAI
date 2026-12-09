"""Daily prayer times for masjids, calculated from the city the owner entered.

Times come from the free Aladhan service (no key). They are calculated start times (adhan), not a
masjid's own iqama times, and the receptionist says so. Any failure returns nothing, never a guess.
"""
from __future__ import annotations

import json
import logging
import urllib.parse
import urllib.request
from datetime import date

logger = logging.getLogger("hajib.prayer")

PRAYERS = ("Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha")
# ISNA for North America, Muslim World League elsewhere, Umm al-Qura for Saudi Arabia.
_METHODS = {"united states": 2, "usa": 2, "us": 2, "canada": 2, "saudi arabia": 4, "ksa": 4}


def method_for(country: str) -> int:
    return _METHODS.get(country.strip().lower(), 3)


def prayer_url(city: str, country: str, on: date) -> str:
    query = urllib.parse.urlencode({"city": city.strip(), "country": country.strip(), "method": method_for(country)})
    return f"https://api.aladhan.com/v1/timingsByCity/{on.strftime('%d-%m-%Y')}?{query}"


def parse_timings(payload: dict) -> dict[str, str]:
    """The six times as HH:MM, or {} when the answer is not what we expect."""
    try:
        timings = payload["data"]["timings"]
    except (KeyError, TypeError):
        return {}
    out = {}
    for name in PRAYERS:
        value = str(timings.get(name, "")).split(" ")[0]
        if len(value) == 5 and value[2] == ":" and value.replace(":", "").isdigit():
            out[name] = value
    return out if len(out) == len(PRAYERS) else {}


def prayer_times(city: str, country: str, on: date, fetch=None, timeout: float = 4.0) -> dict[str, str]:
    if not city.strip() or not country.strip():
        return {}
    url = prayer_url(city, country, on)
    try:
        if fetch is not None:
            payload = fetch(url)
        else:
            req = urllib.request.Request(url, headers={"User-Agent": "hajib-agent"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310 - fixed https host
                payload = json.loads(resp.read(200_000))
        return parse_timings(payload)
    except Exception:
        logger.exception("could not get prayer times")
        return {}
