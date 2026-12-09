"""LiveKit adapter. Thin on purpose: all business rules live in the other modules.

Status: written against livekit-agents 1.9.1 and the LiveKit docs as read on 2026-12-08. It has NOT
been run against LiveKit Cloud because no credentials exist yet (blocker B1 in
docs/implementation-plan.md). Treat it as unverified until `lk agent dev` runs a real session.
"""
from __future__ import annotations

import json
import logging
import asyncio
import os
import time
from datetime import date

from livekit import rtc
from livekit.agents import Agent, AgentServer, AgentSession, JobContext, RunContext, cli, function_tool

from .fixtures import DEMO_A_NUMBER, demo_repository
from .lang import announce_language
from .models import ToolResult
from .prompt import build_instructions
from .repository import TenantRepository
from .tenant import Fallback, resolve_tenant
from .tools import ToolBox
from .voices import is_default, speaks, voice_for

logger = logging.getLogger("hajib.agent")
server = AgentServer()


def _require_env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        # Administrator-facing message. Callers never see this.
        raise RuntimeError(f"Missing required setting {name}. See docs/implementation-plan.md.")
    return value


def check_settings() -> None:
    """Stop at start-up, loudly, when a required setting is missing or is plainly the wrong value.

    Without this a wrong database key only shows up as callers hearing the "not set up" message.
    """
    if os.environ.get("HAJIB_DEMO_MODE") == "1":
        return
    for name in ("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "HAJIB_STT_MODEL", "HAJIB_LLM_MODEL", "HAJIB_TTS_MODEL"):
        _require_env(name)
    if os.environ["SUPABASE_SERVICE_ROLE_KEY"].startswith("sb_publishable_"):
        raise RuntimeError(
            "SUPABASE_SERVICE_ROLE_KEY holds the publishable key. The agent needs the secret key (it starts with sb_secret_)."
        )


def tts_for(voice_name: str | None):
    """The voice for this call. The default voice is the model named in the settings.

    Any other voice the customer picked is asked for by name, with the default as a stand-by: if
    the chosen voice cannot be produced, the caller still hears the receptionist.
    """
    default = _require_env("HAJIB_TTS_MODEL")
    if is_default(voice_name):
        return default
    from livekit.agents import inference

    model, voice = voice_for(voice_name)
    fallback_model, _, fallback_voice = default.partition(":")
    return inference.TTS(model=model, voice=voice, fallback=[{"model": fallback_model, "voice": fallback_voice}])


def load_repository() -> TenantRepository:
    if os.environ.get("HAJIB_DEMO_MODE") == "1":
        logger.warning("DEMO MODE: using in-memory fixture data, not real tenant data")
        return demo_repository()
    from .supabase_repo import SupabaseRepository

    return SupabaseRepository(_require_env("SUPABASE_URL"), _require_env("SUPABASE_SERVICE_ROLE_KEY"))


def _speak(result: ToolResult) -> str:
    return json.dumps({"ok": result.ok, **result.data, "offer_human": result.offer_human}, default=str)


def set_voice_language(tts: object, language: str) -> bool:
    """Tell the voice which language it is about to speak. True when it was told.

    Only a language its model is listed for is ever passed on, so a voice is never asked for
    something it cannot do.
    """
    update = getattr(tts, "update_options", None)
    if update is None or not speaks(getattr(tts, "model", None), language):
        return False
    update(language=language)
    return True


class Receptionist(Agent):
    def __init__(self, box: ToolBox, instructions: str) -> None:
        super().__init__(instructions=instructions)
        self._box = box
        self._voice_language: str | None = None

    def tts_node(self, text, model_settings):
        """Everything spoken passes through here: the greeting and every reply.

        The voice is told the language of each thing it is about to say, English or Arabic, so
        Arabic is read as Arabic. The words themselves are passed on untouched. Same shape as the
        SDK's own tts_node, which also hands back the default node.
        """
        return Agent.default.tts_node(self, announce_language(text, self._follow_language), model_settings)

    def _follow_language(self, language: str) -> None:
        if language == self._voice_language:
            return
        if set_voice_language(self.session.tts, language):
            self._voice_language = language

    @function_tool
    async def get_opening_hours(self, context: RunContext, schedule: str) -> str:
        """Get the opening hours the organization entered: whether it is open right now, today's hours, the regular week, and dated closures or special hours in the next two weeks. schedule names one part of the business, such as office or kitchen. Pass an empty string for the business in general."""
        return _speak(self._box.get_opening_hours(schedule))

    @function_tool
    async def get_schedule(self, context: RunContext, event_type: str, on_date: str) -> str:
        """Get the approved schedule for an event type (for example jumuah) on a date, given as YYYY-MM-DD."""
        try:
            on = date.fromisoformat(on_date)
        except ValueError:
            return _speak(ToolResult(ok=False, data={"reason": "invalid_date"}))
        return _speak(self._box.get_schedule(on, event_type))

    @function_tool
    async def search_knowledge(self, context: RunContext, query: str, question: str) -> str:
        """Search everything this organization approved: its own answers, its website and its notes. Use it for any question about the organization. query is a few keywords. question is the caller's question as one short English sentence."""
        return _speak(self._box.search_knowledge(query, question))

    @function_tool
    async def report_unanswered(self, context: RunContext, question: str) -> str:
        """Call this when search results came back but did not contain the answer. question is the caller's question as one short English sentence. The organization's owner will see it and can write the answer."""
        return _speak(self._box.report_unanswered(question))

    @function_tool
    async def resolve_transfer(self, context: RunContext, intent: str) -> str:
        """Find who the caller may be connected to right now for this intent, such as general."""
        return _speak(self._box.resolve_transfer(intent))

    @function_tool
    async def transfer_to_contact(self, context: RunContext, contact_id: str) -> str:
        """Try to connect the caller to a contact returned by resolve_transfer. Reports the real outcome."""
        return _speak(self._box.transfer_to_contact(contact_id))

    @function_tool
    async def create_message(self, context: RunContext, name: str, callback: str, summary: str, urgency: str) -> str:
        """Save a message for staff. urgency is normal or urgent. Callback is a phone number or email."""
        return _speak(self._box.create_message(name, callback, summary, urgency))


@server.rtc_session(agent_name="hajib-receptionist")
async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()
    participant = await ctx.wait_for_participant()

    # Tenant comes from the number the carrier delivered the call to, never from caller ID.
    if participant.kind == rtc.ParticipantKind.PARTICIPANT_KIND_SIP:
        dialed = participant.attributes.get("sip.trunkPhoneNumber")
    elif os.environ.get("HAJIB_DEMO_MODE") == "1":
        dialed = os.environ.get("HAJIB_DEMO_NUMBER", DEMO_A_NUMBER)  # browser test, demo only
    else:
        dialed = None

    repo = load_repository()
    resolved = resolve_tenant(repo, dialed)

    session = AgentSession(
        stt=_require_env("HAJIB_STT_MODEL"),
        llm=_require_env("HAJIB_LLM_MODEL"),
        tts=tts_for(None if isinstance(resolved, Fallback) else resolved.config.voice),
    )

    if isinstance(resolved, Fallback):
        await session.start(agent=Agent(instructions="Say the given sentence once, then stop."), room=ctx.room, record=False)
        await session.say(resolved.greeting)
        ctx.shutdown(reason="no_tenant_for_route")
        return

    # Call log: best effort. A database hiccup must never break a live call.
    started = time.monotonic()
    call_id = ""
    record_call = getattr(repo, "record_call", None)
    finish_call = getattr(repo, "finish_call", None)
    if record_call is not None:
        try:
            call_id = await asyncio.to_thread(record_call, resolved.organization_id, ctx.room.name, dialed)
        except Exception:
            logger.exception("could not record the start of the call")

    async def _close_call_record() -> None:
        if not call_id or finish_call is None:
            return
        try:
            seconds = int(time.monotonic() - started)
            await asyncio.to_thread(finish_call, resolved.organization_id, call_id, seconds, "completed")
        except Exception:
            logger.exception("could not record the end of the call")

    ctx.add_shutdown_callback(_close_call_record)

    box = ToolBox(repo, resolved)
    agent = Receptionist(box, build_instructions(resolved.config))
    await session.start(agent=agent, room=ctx.room, record=False)  # recording stays off
    await session.say(resolved.config.greeting)


if __name__ == "__main__":
    check_settings()
    cli.run_app(server)
