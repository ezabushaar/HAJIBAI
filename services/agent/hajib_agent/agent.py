"""LiveKit adapter. Thin on purpose: all business rules live in the other modules.

Status: written against livekit-agents 1.9.1 and the LiveKit docs as read on 2026-12-08. It has NOT
been run against LiveKit Cloud because no credentials exist yet (blocker B1 in
docs/implementation-plan.md). Treat it as unverified until `lk agent dev` runs a real session.
"""
from __future__ import annotations

import copy
import dataclasses
import json
import logging
import asyncio
import os
import time
from datetime import date, datetime, timezone

from livekit import api, rtc
from pydantic import BaseModel
from livekit.agents import Agent, AgentServer, AgentSession, JobContext, RunContext, cli, function_tool

from .calls import SUMMARY_INSTRUCTIONS, Transcript, choose_greeting, closed_now, goodbye_for
from .guards import LoopGuard, ReplyTimer, caller_mood, looks_like_spam, mood_tags
from .fixtures import DEMO_A_NUMBER, demo_repository
from .hooks import call_payload, clean_tags, notify_site, send_webhook
from .lang import announce_language
from .models import ToolResult
from .prompt import build_instructions
from .speech import MIN_UNHEARD_SPEECH, PHONE_TURN_HANDLING, TRANSCRIPTION_TIMEOUT, phrase, vocabulary_terms
from .repository import TenantRepository
from .tenant import Fallback, resolve_tenant, resolve_test_tenant, web_test_org
from .tools import ToolBox
from .personas import speed_options
from .voices import is_default, language_code, voice_for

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


def tts_for(voice_name: str | None, speed: str | None = None):
    """The voice for this call. The default voice is the model named in the settings.

    Any other voice the customer picked is asked for by name, with the default as a stand-by: if
    the chosen voice cannot be produced, the caller still hears the receptionist.
    """
    default = _require_env("HAJIB_TTS_MODEL")
    default_model, _, default_voice = default.partition(":")
    if is_default(voice_name) and not speed_options(default_model, speed):
        return default
    from livekit.agents import inference

    if is_default(voice_name):
        return inference.TTS(model=default_model, voice=default_voice, extra_kwargs=speed_options(default_model, speed))
    model, voice = voice_for(voice_name)
    extra = speed_options(model, speed)
    return inference.TTS(
        model=model,
        voice=voice,
        fallback=[{"model": default_model, "voice": default_voice}],
        **({"extra_kwargs": extra} if extra else {}),
    )


def session_options(config, contact_labels: list[str] | None = None) -> dict:
    """Everything AgentSession is built with for one phone call. Argument names checked against 1.9.1.

    Turn-taking is pinned for phone lines (see speech.py). The organization's name is given to the
    speech-to-text as a word to expect, so it is heard right when the caller says it.
    """
    options = {
        "stt": _require_env("HAJIB_STT_MODEL"),
        "llm": _require_env("HAJIB_LLM_MODEL"),
        "tts": tts_for(None if config is None else config.voice, None if config is None else config.speaking_speed),
        "turn_handling": copy.deepcopy(PHONE_TURN_HANDLING),
        "transcription_timeout": TRANSCRIPTION_TIMEOUT,
        "user_away_timeout": float(config.silence_seconds) if config else 15.0,
    }
    if config is not None:
        terms = vocabulary_terms(config.organization_name, contact_labels or [], config.vocabulary)
        if terms:
            options["stt_context_options"] = {"keyterms": terms}
    return options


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

    Only a language its model is listed for is ever passed on, in the code that model lists (for
    example "ar-SA" where a model lists no plain "ar"), so a voice is never asked for something it
    cannot do.
    """
    update = getattr(tts, "update_options", None)
    code = language_code(getattr(tts, "model", None), language)
    if update is None or code is None:
        return False
    update(language=code)
    return True


class OrderLine(BaseModel):
    """One line of an order: what the caller asked for and how many."""

    item: str
    quantity: int


class Receptionist(Agent):
    def __init__(self, box: ToolBox, instructions: str, end_call=None, on_name=None) -> None:
        super().__init__(instructions=instructions)
        self._box = box
        self._on_name = on_name  # (name) -> None: remembers the caller's name for next time
        self.tags: set[str] = set()
        self._voice_language: str | None = None
        self.language: str | None = None  # the language of the last thing said, "en" or "ar"
        self._end_call = end_call  # async (reason) -> None, set for live calls

    def tts_node(self, text, model_settings):
        """Everything spoken passes through here: the greeting and every reply.

        The voice is told the language of each thing it is about to say, English or Arabic, so
        Arabic is read as Arabic. The words themselves are passed on untouched. Same shape as the
        SDK's own tts_node, which also hands back the default node.
        """
        return Agent.default.tts_node(self, announce_language(text, self._follow_language), model_settings)

    def _follow_language(self, language: str) -> None:
        self.language = language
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
    async def transfer_to_contact(self, context: RunContext, contact_id: str, caller_name: str, reason: str) -> str:
        """Try to connect the caller to a contact returned by resolve_transfer. caller_name and reason are what the caller said, in a few words, or empty. Reports the real outcome and what to do if no one answers."""
        return _speak(self._box.transfer_to_contact(contact_id, caller_name, reason))

    @function_tool
    async def end_call(self, context: RunContext) -> str:
        """End the call after the goodbye. Use only when the caller has what they need or said goodbye."""
        if self._end_call is None:
            return _speak(ToolResult(ok=False, data={"reason": "not_available"}))
        await context.wait_for_playout()
        await self._end_call("receptionist_ended")
        return _speak(ToolResult(ok=True, data={"ended": True}))

    @function_tool
    async def check_callback(self, context: RunContext, callback: str) -> str:
        """Check a callback phone number or email before saving a message. For a phone number it returns read_back_en and read_back_ar: say the one in the caller's language, exactly as written, and ask if it is right."""
        return _speak(self._box.check_callback(callback))

    @function_tool
    async def create_message(self, context: RunContext, name: str, callback: str, summary: str, urgency: str) -> str:
        """Save a message for staff. urgency is normal or urgent. Callback is a phone number or email."""
        result = self._box.create_message(name, callback, summary, urgency)
        if result.ok and self._on_name is not None:
            self._on_name(name)
        return _speak(result)

    @function_tool
    async def get_services(self, context: RunContext) -> str:
        """The organization's services or menu with prices, exactly as the owner wrote them. Use it for any price question before searching knowledge."""
        return _speak(self._box.get_services())

    @function_tool
    async def request_appointment(
        self, context: RunContext, name: str, callback: str, preferred_time: str, reason: str, service: str
    ) -> str:
        """Save an appointment request after check_callback. preferred_time is the caller's words, such as Friday afternoon. service may be empty. Nothing is booked: the owner confirms."""
        result = self._box.request_appointment(name, callback, preferred_time, reason, service)
        if result.ok and self._on_name is not None:
            self._on_name(name)
        return _speak(result)

    @function_tool
    async def take_order(
        self, context: RunContext, name: str, callback: str, items: list[OrderLine], pickup_time: str, notes: str
    ) -> str:
        """Save an order after reading it back and after check_callback. items is a list of objects with item and quantity. pickup_time is the caller's words. notes may be empty."""
        lines = [i.model_dump() if isinstance(i, BaseModel) else i for i in items]
        result = self._box.take_order(name, callback, lines, pickup_time, notes)
        if result.ok and self._on_name is not None:
            self._on_name(name)
        return _speak(result)

    @function_tool
    async def tag_call(self, context: RunContext, tags: list[str]) -> str:
        """Label this call for the owner. Use any of: new_lead (a possible new customer), existing_customer, urgent, spam, wrong_number."""
        kept = clean_tags(tags)
        self.tags.update(kept)
        return _speak(ToolResult(ok=bool(kept), data={"tags": sorted(self.tags)}))


@server.rtc_session(agent_name="hajib-receptionist")
async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()
    participant = await ctx.wait_for_participant()

    # Tenant comes from the number the carrier delivered the call to, never from caller ID.
    # A test call from the dashboard names its organization in the dispatch the website created.
    test_org = None
    if participant.kind == rtc.ParticipantKind.PARTICIPANT_KIND_SIP:
        dialed = participant.attributes.get("sip.trunkPhoneNumber")
    elif os.environ.get("HAJIB_DEMO_MODE") == "1":
        dialed = os.environ.get("HAJIB_DEMO_NUMBER", DEMO_A_NUMBER)  # browser test, demo only
    else:
        dialed = None
        test_org = web_test_org(getattr(ctx.job, "metadata", None))

    repo = load_repository()
    resolved = resolve_test_tenant(repo, test_org) if test_org else resolve_tenant(repo, dialed)
    caller = participant.attributes.get("sip.phoneNumber") if participant.kind == rtc.ParticipantKind.PARTICIPANT_KIND_SIP else None

    async def hang_up() -> None:
        try:
            await ctx.api.room.delete_room(api.DeleteRoomRequest(room=ctx.room.name))
        except Exception:
            logger.exception("could not hang up")
        ctx.shutdown(reason="call_ended")

    # Blocked numbers are dropped before anything is said or recorded.
    if not isinstance(resolved, Fallback) and caller:
        is_blocked = getattr(repo, "is_blocked", None)
        try:
            if is_blocked is not None and await asyncio.to_thread(is_blocked, resolved.organization_id, caller):
                logger.info("blocked caller dropped")
                await hang_up()
                return
        except Exception:
            logger.exception("could not check the blocked list")

    config = None if isinstance(resolved, Fallback) else resolved.config
    # Names of the people and desks a caller may ask for, so speech recognition expects them.
    contact_labels: list[str] = []
    if config is not None:
        try:
            contact_labels = [c.label for c in await asyncio.to_thread(repo.contacts, resolved.organization_id) if c.enabled and c.approved]
        except Exception:
            logger.exception("could not load contact names for speech recognition")
    session = AgentSession(**session_options(config, contact_labels))

    if isinstance(resolved, Fallback):
        await session.start(agent=Agent(instructions="Say the given sentence once, then stop."), room=ctx.room, record=False)
        await session.say(resolved.greeting)
        ctx.shutdown(reason="no_tenant_for_route")
        return

    org = resolved.organization_id
    web_test = bool(test_org)
    if web_test:
        # Test calls are short, are not logged as calls and do not count toward the trial.
        config = dataclasses.replace(config, max_call_minutes=min(config.max_call_minutes, 5), webhook_url="")
    started = time.monotonic()
    started_at = datetime.now(timezone.utc).isoformat()
    agent_ref: dict = {}
    call_id = ""
    ended = {"reason": "caller_hung_up", "done": False}
    transcript = Transcript()
    auto_tags: list[str] = []
    caller_lines: list[str] = []
    loop_guard = LoopGuard()
    reply_timer = ReplyTimer()
    # A number that keeps calling and hanging up is marked as spam for the owner. The call still goes ahead.
    recent_calls = getattr(repo, "recent_calls", None)
    if caller and recent_calls is not None and not web_test:
        try:
            if looks_like_spam(await asyncio.to_thread(recent_calls, org, caller), datetime.now(timezone.utc)):
                auto_tags.append("spam")
        except Exception:
            logger.exception("could not check for repeated short calls")
    record_call = getattr(repo, "record_call", None)
    finish_call = getattr(repo, "finish_call", None)
    save_details = getattr(repo, "save_call_details", None)
    # Call log: best effort. A database hiccup must never break a live call.
    if record_call is not None and not web_test:
        try:
            call_id = await asyncio.to_thread(record_call, org, ctx.room.name, dialed, None, caller)
        except TypeError:
            call_id = await asyncio.to_thread(record_call, org, ctx.room.name, dialed)
        except Exception:
            logger.exception("could not record the start of the call")

    @session.on("conversation_item_added")
    def _keep(ev) -> None:
        item = ev.item
        text = getattr(item, "text_content", None)
        role = getattr(item, "role", "")
        if not text:
            return
        if config.transcripts_enabled:
            transcript.add(role, text)
        if role == "user":
            # Kept in memory for this call only, to mark urgent or upset callers. Never saved unless
            # the owner turned transcripts on.
            caller_lines.append(text[:500])
            del caller_lines[:-40]
        elif role == "assistant" and loop_guard.add(text) and not ended["done"]:
            asyncio.create_task(_stuck())

    @session.on("user_state_changed")
    def _caller_turn(ev) -> None:
        if getattr(ev, "old_state", None) == "speaking" and getattr(ev, "new_state", None) == "listening":
            # The SDK backdates speech_timestamp to when the caller really stopped, when it knows.
            reply_timer.caller_stopped(getattr(ev, "speech_timestamp", None) or getattr(ev, "created_at", None) or time.time())

    @session.on("agent_state_changed")
    def _receptionist_turn(ev) -> None:
        if getattr(ev, "new_state", None) == "speaking":
            reply_timer.receptionist_started(getattr(ev, "created_at", None) or time.time())

    agent_ref: dict = {}

    def _language() -> str | None:
        agent = agent_ref.get("agent")
        return getattr(agent, "language", None)

    async def end_call(reason: str) -> None:
        if ended["done"]:
            return
        ended["done"] = True
        ended["reason"] = reason
        try:
            handle = session.say(goodbye_for(config, _language()), allow_interruptions=False)
            await handle.wait_for_playout()
        except Exception:
            logger.exception("could not say goodbye")
        await hang_up()

    async def _stuck() -> None:
        # The receptionist has said the same thing three times: stop going round in circles.
        try:
            await session.say(phrase("loop", _language()), allow_interruptions=False).wait_for_playout()
        except Exception:
            logger.exception("could not say the loop line")
        await end_call("loop")

    async def _summary() -> str | None:
        if not transcript.caller_spoke():
            return None
        try:
            from livekit.agents import inference
            from livekit.agents.llm import ChatContext

            chat = ChatContext()
            chat.add_message(role="system", content=SUMMARY_INSTRUCTIONS)
            chat.add_message(role="user", content=transcript.as_text()[:12000])
            out = []
            async with inference.LLM(model=_require_env("HAJIB_LLM_MODEL")).chat(chat_ctx=chat) as stream:
                async for chunk in stream:
                    if chunk.delta and chunk.delta.content:
                        out.append(chunk.delta.content)
            return "".join(out).strip() or None
        except Exception:
            logger.exception("could not summarize the call")
            return None

    async def _close_call_record() -> None:
        if not call_id:
            return
        try:
            if finish_call is not None:
                await asyncio.to_thread(finish_call, org, call_id, int(time.monotonic() - started), "completed")
            if save_details is not None:
                kept = transcript.turns if config.transcripts_enabled else None
                summary = await _summary() if config.transcripts_enabled else None
                chosen = list(agent_ref["agent"].tags) if agent_ref.get("agent") else []
                tags = clean_tags(chosen + auto_tags + mood_tags(caller_mood(caller_lines)))
                reply_ms = reply_timer.median_ms()
                try:
                    await asyncio.to_thread(save_details, org, call_id, kept, summary, ended["reason"], tags, reply_ms)
                except TypeError:
                    try:
                        await asyncio.to_thread(save_details, org, call_id, kept, summary, ended["reason"], tags)
                    except TypeError:
                        await asyncio.to_thread(save_details, org, call_id, kept, summary, ended["reason"])
                if config.webhook_url:
                    payload = call_payload(
                        call_id=call_id, organization_name=config.organization_name, caller=caller,
                        started_at=started_at, seconds=int(time.monotonic() - started), summary=summary,
                        tags=tags, ended_reason=ended["reason"],
                    )
                    await asyncio.to_thread(send_webhook, config.webhook_url, payload)
                # The owner's email about this call. The site checks the setting and sends it once.
                await asyncio.to_thread(notify_site, call_id)
        except Exception:
            logger.exception("could not record the end of the call")

    ctx.add_shutdown_callback(_close_call_record)

    # Silence: ask once, then end the call if the caller still says nothing.
    async def _on_away() -> None:
        try:
            handle = session.say(phrase("silence", _language()))
            await handle.wait_for_playout()
            await asyncio.sleep(max(5.0, config.silence_seconds / 2))
            if session.user_state == "away" and not ended["done"]:
                await end_call("silence")
        except Exception:
            logger.exception("silence handling failed")

    @session.on("user_state_changed")
    def _away(ev) -> None:
        if getattr(ev, "new_state", None) == "away" and not ended["done"]:
            asyncio.create_task(_on_away())

    # Length limit: warn a minute before, then end.
    async def _limit() -> None:
        total = config.max_call_minutes * 60
        await asyncio.sleep(max(0, total - 60))
        if not ended["done"]:
            try:
                await session.say(phrase("wrap_up", _language())).wait_for_playout()
            except Exception:
                logger.exception("could not warn about the time limit")
        await asyncio.sleep(60)
        await end_call("time_limit")

    box = ToolBox(repo, resolved)
    reasons_for = getattr(repo, "call_reasons", None)
    reasons = []
    if reasons_for is not None:
        try:
            reasons = await asyncio.to_thread(reasons_for, org)
        except Exception:
            logger.exception("could not load call reasons")
    hours_for = getattr(repo, "hours", None)
    exceptions_for = getattr(repo, "exceptions", None)
    greeting = config.greeting
    is_closed = False
    try:
        if hours_for is not None and exceptions_for is not None:
            windows = await asyncio.to_thread(hours_for, org)
            exceptions = await asyncio.to_thread(exceptions_for, org)
            now = datetime.now(timezone.utc)
            greeting = choose_greeting(config, windows, exceptions, now)
            is_closed = closed_now(windows, exceptions, now, config.timezone)
    except Exception:
        logger.exception("could not choose the greeting, using the usual one")
    if config.transcripts_enabled:
        greeting = f"{greeting} This call is transcribed."

    # A returning caller is greeted by name. Only a name already on file is used.
    known_name = ""
    caller_name = getattr(repo, "caller_name", None)
    remember = getattr(repo, "record_caller", None)
    if caller and caller_name is not None:
        try:
            known_name = await asyncio.to_thread(caller_name, org, caller)
        except Exception:
            logger.exception("could not look up the caller")
    if caller and remember is not None:
        try:
            await asyncio.to_thread(remember, org, caller, "")
        except Exception:
            logger.exception("could not count the caller")

    def _remember_name(name: str) -> None:
        if caller and remember is not None and not known_name:
            asyncio.get_event_loop().run_in_executor(None, remember, org, caller, name)

    instructions = build_instructions(config, reasons, closed_now=is_closed)
    try:
        intents = box.transfer_intents()
    except Exception:
        logger.exception("could not load transfer reasons")
        intents = []
    if intents:
        instructions += (
            "\n\nTransfer reasons the owner set up, to pass to resolve_transfer as the intent: "
            + ", ".join(" ".join(i.split())[:40] for i in intents)
            + ". Use general when none fits."
        )
    if known_name:
        instructions += (
            f"\n\nThis caller has called before and gave the name {' '.join(known_name.split())[:60]}. "
            "Use the name warmly once, for example after they say what they need. If they say it is someone else, drop it."
        )
    instructions += (
        "\n\nWhen it is clear, call tag_call: new_lead for a possible new customer, existing_customer, urgent, upset, spam or wrong_number."
    )
    agent = Receptionist(box, instructions, end_call=end_call, on_name=_remember_name)
    agent_ref["agent"] = agent
    agent_ref["agent"] = agent

    # Repair: the caller spoke but no words came through. Ask once, briefly, in their language,
    # instead of leaving them in silence. Very short sounds are line noise, not speech.
    @session.on("user_transcription_timeout")
    def _not_heard(ev) -> None:
        if ended["done"] or getattr(ev, "speech_duration", 0.0) < MIN_UNHEARD_SPEECH:
            return
        if session.agent_state == "speaking":
            return
        try:
            session.say(phrase("repeat", _language()))
        except Exception:
            logger.exception("could not ask the caller to repeat")

    await session.start(agent=agent, room=ctx.room, record=False)  # audio recording stays off
    limit_task = asyncio.create_task(_limit())
    ctx.add_shutdown_callback(lambda: limit_task.cancel())
    await session.say(greeting)


if __name__ == "__main__":
    check_settings()
    cli.run_app(server)
