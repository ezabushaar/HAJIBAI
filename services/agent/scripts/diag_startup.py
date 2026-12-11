"""Read-only: time every start-of-call step against the live database for one dialed number.

Prints timings and errors only, never data or keys. Writes nothing (record_caller, record_call and
every other write are skipped).
"""
import asyncio
import os
import sys
import time
import traceback

from hajib_agent.agent import build_instructions, session_options, tts_for
from hajib_agent.supabase_repo import SupabaseRepository
from hajib_agent.tenant import resolve_tenant
from hajib_agent.tools import ToolBox
from hajib_agent.usage import check_usage


def step(name, fn, *args):
    t = time.perf_counter()
    try:
        out = fn(*args)
        print(f"OK   {name}: {time.perf_counter() - t:.2f}s", flush=True)
        return out
    except Exception as e:  # noqa: BLE001
        print(f"FAIL {name}: {time.perf_counter() - t:.2f}s {type(e).__name__}: {str(e)[:300]}", flush=True)
        traceback.print_exc(limit=4)
        return None


def main(dialed: str, caller: str) -> None:
    repo = SupabaseRepository(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
    resolved = step("resolve_tenant", resolve_tenant, repo, dialed)
    if resolved is None or not hasattr(resolved, "config"):
        print("no tenant:", type(resolved).__name__)
        return
    cfg = resolved.config
    org = resolved.organization_id
    print("config:", {k: getattr(cfg, k, None) for k in ("voice", "speaking_speed", "transcripts_enabled", "live_listen", "max_call_minutes", "silence_seconds", "background_sound", "persona", "languages", "timezone")})
    step("session_options", session_options, cfg)
    step("tts_for", tts_for, cfg.voice, cfg.speaking_speed)
    step("is_blocked", repo.is_blocked, org, caller)
    step("usage_check", lambda: asyncio.run(check_usage(getattr(repo, "usage_check", None), org)))
    box = ToolBox(repo, resolved)
    step("team", box.team)
    step("ring_seconds", getattr(repo, "ring_seconds", lambda o: None), org)
    reasons = step("call_reasons", repo.call_reasons, org) or []
    step("hours", repo.hours, org)
    step("exceptions", repo.exceptions, org)
    step("caller_name", repo.caller_name, org, caller)
    step("build_instructions", build_instructions, cfg, reasons)
    step("preload (knowledge read + index)", box.preload)
    r = step("search_knowledge hours", box.search_knowledge, "hours open", "When are you open?")
    print("search ok:", getattr(r, "ok", None), "chars:", len(str(getattr(r, "data", ""))))
    step("get_opening_hours", box.get_opening_hours, "")
    step("contacts", repo.contacts, org)
    step("resolve_transfer", box.resolve_transfer, "general")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])


async def synth(name: str, tts, text: str) -> None:
    t = time.perf_counter()
    first = None
    frames = 0
    try:
        async with tts.synthesize(text) as stream:
            async for ev in stream:
                frames += 1
                if first is None:
                    first = time.perf_counter() - t
        print(f"OK   tts {name}: first audio {first if first is None else round(first, 2)}s, total {time.perf_counter() - t:.2f}s, frames {frames}", flush=True)
    except Exception as e:  # noqa: BLE001
        print(f"FAIL tts {name}: {time.perf_counter() - t:.2f}s {type(e).__name__}: {str(e)[:300]}", flush=True)


def voices() -> None:
    from livekit.agents import inference

    text = "Thank you for calling Brothers Wholesale. I am the AI receptionist. How can I help you today?"
    lulwa = tts_for("lulwa", "slow")
    if isinstance(lulwa, str):
        m, _, v = lulwa.partition(":")
        lulwa = inference.TTS(model=m, voice=v)

    async def run():
        from livekit.agents.utils import http_context

        async with http_context.open():
            await _all()

    async def _all():
        await synth("lulwa as configured", lulwa, text)
        await synth("lulwa alone (no fallback)", inference.TTS(model="gradium/default", voice="DjFqCfJnU00O0JE8"), text)
        await synth("jacqueline default", inference.TTS(model="cartesia/sonic-3", voice="9626c31c-bec5-4cca-baa8-f8ba9e84c8bc"), text)

    asyncio.run(run())


if __name__ == "__main__" and len(sys.argv) > 3 and sys.argv[3] == "voices":
    voices()
