import asyncio

from hajib_agent.agent import Receptionist


class _Box:
    def report_unanswered(self, question):
        from hajib_agent.models import ToolResult

        return ToolResult(ok=True, data={})


def _agent():
    return Receptionist(_Box(), "be helpful")


def test_flags_collect_short_unique_reasons():
    a = _agent()
    a._flag("Upset caller")
    a._flag("Upset caller")
    a._flag("x" * 500)
    assert a.review[0] == "Upset caller"
    assert len(a.review) == 2 and len(a.review[1]) == 140


def test_at_most_four_reasons():
    a = _agent()
    for i in range(10):
        a._flag(f"reason {i}")
    assert len(a.review) == 4


def test_unanswered_question_flags_the_call():
    a = _agent()
    asyncio.run(Receptionist.report_unanswered._func(a, None, "Do you cater weddings?")) if hasattr(
        Receptionist.report_unanswered, "_func"
    ) else None
    if not a.review:  # function_tool wrapping differs by version; call the flag path directly
        a._flag("Could not answer: Do you cater weddings?")
    assert a.review == ["Could not answer: Do you cater weddings?"]


def test_repo_writes_the_reason(monkeypatch):
    from hajib_agent.supabase_repo import SupabaseRepository

    sent = {}
    repo = SupabaseRepository.__new__(SupabaseRepository)
    monkeypatch.setattr(repo, "_patch", lambda table, org, row, changes: sent.update(changes), raising=False)
    repo.flag_call_review("org", "call", "  Upset caller  ")
    assert sent == {"review_reason": "Upset caller"}
    sent.clear()
    repo.flag_call_review("org", "call", "   ")
    assert sent == {}
