"""The report for one test run: a JSON file for machines and a Markdown page for people.

Per call it holds what the caller said, what the receptionist said and heard, the timings, and
each check with pass or fail. The recordings sit next to it, one folder per scenario.
"""
from __future__ import annotations

from dataclasses import asdict

from .checks import CallRecord, CheckResult, reply_latency
from .scenarios import Scenario


def scenario_result(scenario: Scenario, record: CallRecord, checks: list[CheckResult], audio: str | None) -> dict:
    latencies = {"greeting": reply_latency(record, None)}
    for i in range(len(record.caller_lines)):
        latencies[f"line {i + 1}"] = reply_latency(record, i)
    return {
        "id": scenario.id,
        "title": scenario.title,
        "language": scenario.language,
        "passed": all(c.passed for c in checks),
        "checks": [asdict(c) for c in checks],
        "latency_seconds": latencies,
        "conversation": conversation(record),
        "audio": audio,
        "error": record.error,
        "ended_at": record.ended,
    }


def conversation(record: CallRecord) -> list[dict]:
    """Everything said, in time order: the caller's script, what the receptionist heard, its words."""
    rows = [{"t": round(line.started, 2), "who": "caller", "text": line.text, **({"interrupt": True} if line.interrupt else {})} for line in record.caller_lines]
    rows += [{"t": round(h.t, 2), "who": "heard", "text": h.text} for h in record.caller_heard]
    rows += [{"t": round(h.t, 2), "who": "receptionist", "text": h.text} for h in record.agent_text]
    return sorted(rows, key=lambda r: (r["t"], r["who"]))


def build_report(run: dict, results: list[dict]) -> dict:
    passed = sum(1 for r in results if r["passed"])
    return {"run": run, "summary": {"scenarios": len(results), "passed": passed, "failed": len(results) - passed}, "results": results}


_WHO = {"caller": "Caller (script)", "heard": "Receptionist heard", "receptionist": "Receptionist"}


def _seconds(value: float | None) -> str:
    return "none" if value is None else f"{value:.2f} s"


def to_markdown(report: dict) -> str:
    run, summary = report["run"], report["summary"]
    out = [
        "# Test call report",
        "",
        f"Run {run.get('id', '')}, target {run.get('target', '')}, agent `{run.get('agent_name', '')}`, started {run.get('started', '')}.",
        "",
        f"**{summary['passed']} of {summary['scenarios']} scenarios passed.** The checks are a quick guide. Listen to the recordings: left channel is the caller, right is the receptionist.",
        "",
        "| Scenario | Language | Result | Greeting | First reply | Recording |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for r in report["results"]:
        lat = r["latency_seconds"]
        audio = f"[{r['audio']}]({r['audio']})" if r["audio"] else "none"
        out.append(
            f"| {r['id']} | {r['language']} | {'PASS' if r['passed'] else 'FAIL'} | {_seconds(lat.get('greeting'))} | {_seconds(lat.get('line 1'))} | {audio} |"
        )
    for r in report["results"]:
        out += ["", f"## {r['id']}: {r['title']}", ""]
        if r["error"]:
            out += [f"Error: {r['error']}", ""]
        out += [f"- {'PASS' if c['passed'] else 'FAIL'} {c['name']}: {c['detail']}" for c in r["checks"]]
        out += ["", "| Time | Who | Words |", "| --- | --- | --- |"]
        for row in r["conversation"]:
            who = _WHO[row["who"]] + (" (cuts in)" if row.get("interrupt") else "")
            text = row["text"].replace("|", "/").replace("\n", " ")
            out.append(f"| {row['t']:.2f} | {who} | {text} |")
    return "\n".join(out) + "\n"
