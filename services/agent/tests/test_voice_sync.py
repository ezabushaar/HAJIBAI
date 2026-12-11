"""Every voice the dashboard offers must exist in the receptionist.

A voice picked in the dashboard but unknown here silently falls back to the default voice, so the
owner hears something other than what they chose. This test fails the build instead.
"""
import re
from pathlib import Path

from hajib_agent.voices import VOICES

DASHBOARD_VOICES = Path(__file__).resolve().parents[3] / "apps" / "dashboard" / "lib" / "core" / "voices.ts"


def test_every_dashboard_voice_is_known_to_the_receptionist():
    if not DASHBOARD_VOICES.exists():  # the agent built on its own, without the dashboard next to it
        return
    offered = set(re.findall(r'key:\s*"([a-z0-9_-]+)"', DASHBOARD_VOICES.read_text()))
    assert offered, "no voices found in the dashboard list"
    missing = sorted(offered - set(VOICES))
    assert not missing, f"the dashboard offers voices the receptionist does not have: {missing}"
