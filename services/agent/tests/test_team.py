import asyncio

from hajib_agent import agent as agent_module
from hajib_agent import demos
from hajib_agent.dialer import DialResult
from hajib_agent.fixtures import demo_repository
from hajib_agent.models import Message
from hajib_agent.team import TeamLine, directory, find_line, line_for_direct_number, parse_line, ring_line
from hajib_agent.tenant import resolve_tenant
from hajib_agent.tools import ToolBox

OMAR = TeamLine(id="l-omar", extension="101", name="Omar Haddad", direct_e164="+13175550101", cell_e164="+13175550177", ring_cell=True)
SARA = TeamLine(id="l-sara", extension="102", name="Sara")
AHMED1 = TeamLine(id="l-a1", extension="103", name="Ahmed Ali")
AHMED2 = TeamLine(id="l-a2", extension="104", name="Ahmed Saleh")
HIDDEN = TeamLine(id="l-h", extension="105", name="Owner", take_calls=False)
LINES = [OMAR, SARA, AHMED1, AHMED2, HIDDEN]


def test_the_website_demo_uses_the_industry_demo_businesses():
    assert agent_module.industry_demo_repository is demos.demo_repository


def test_find_by_extension_or_name_and_never_guess_between_two():
    assert find_line(LINES, "101") is OMAR
    assert find_line(LINES, "extension ١٠٢") is SARA
    assert find_line(LINES, "omar") is OMAR
    assert find_line(LINES, "Ahmed") is None  # two Ahmeds: ask, never pick one
    assert find_line(LINES, "ahmed saleh") is AHMED2
    assert find_line(LINES, "Owner") is None  # not open to the receptionist
    assert find_line(LINES, "999") is None


def test_directory_has_names_and_extensions_only():
    d = directory(LINES)
    assert {"name": "Sara", "extension": "102"} in d
    assert all(set(x) == {"name", "extension"} for x in d)
    assert "Owner" not in [x["name"] for x in d]


def test_direct_numbers_and_parsing():
    assert line_for_direct_number(LINES, "+13175550101") is OMAR
    assert line_for_direct_number(LINES, "+13175550100") is None
    line = parse_line({"id": "x", "extension": "101", "display_name": "  Omar  ", "ring_cell": True})
    assert line.name == "Omar" and line.ring_cell and line.reachable


def _ring(line, *, joined: bool, cell: str | None, cell_delay=0.05, join_delay=0.01):
    events = []

    async def person_joined(timeout):
        await asyncio.sleep(join_delay)
        return joined

    async def dial_cell(phone):
        await asyncio.sleep(cell_delay)
        return DialResult(cell or "no_answer")

    async def drop_cell():
        events.append("drop_cell")

    out = asyncio.run(
        ring_line(
            line,
            ring_seconds=1,
            start_ring=lambda: "ring-1",
            finish_ring=lambda rid, status, via: events.append((status, via)),
            person_joined=person_joined,
            dial_cell=dial_cell if cell is not None else None,
            drop_cell=drop_cell,
        )
    )
    return out, events


def test_browser_answers_first_and_the_cell_stops_ringing():
    out, events = _ring(OMAR, joined=True, cell="connected", cell_delay=0.5)
    assert out == "browser"
    assert events == ["drop_cell"]


def test_cell_answers_first():
    out, events = _ring(OMAR, joined=False, cell="connected", cell_delay=0.01, join_delay=0.3)
    assert out == "cell"
    assert ("answered", "cell") in events


def test_nobody_answers_and_the_ring_is_marked_missed():
    out, events = _ring(OMAR, joined=False, cell="no_answer")
    assert out == "no_answer"
    assert events == [("missed", None)]


class _Repo:
    """The demo repository plus a team."""

    def __init__(self):
        self.inner = demo_repository()
        self.saved: list[Message] = []

    def __getattr__(self, name):
        return getattr(self.inner, name)

    def team_lines(self, org):
        return LINES

    def save_message(self, message):
        self.saved.append(message)
        return "m1"


def _box():
    repo = _Repo()
    ctx = resolve_tenant(repo.inner, "+15550100001")
    return ToolBox(repo, ctx), repo


def test_connect_reports_the_real_outcome_and_a_message_is_for_that_person():
    box, repo = _box()

    async def ringer(line):
        return "no_answer"

    box.ringer = ringer
    result = asyncio.run(box.connect_to_team("Sara"))
    assert not result.ok and result.data["outcome"] == "no_answer" and result.data["next"] == "take_message"
    box.create_message("Mona", "+13175550111", "Call me back about the order", "normal")
    assert repo.saved[0].line_id == "l-sara"


def test_connect_without_a_ringer_never_claims_a_connection():
    box, _ = _box()
    result = asyncio.run(box.connect_to_team("101"))
    assert result.data["outcome"] == "not_attempted"


def test_connected():
    box, _ = _box()

    async def ringer(line):
        return "browser"

    box.ringer = ringer
    assert asyncio.run(box.connect_to_team("omar")).data == {"outcome": "connected", "person": "Omar Haddad"}
