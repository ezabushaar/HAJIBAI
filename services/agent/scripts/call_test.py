"""Scripted test calls to the voice receptionist, without the phone network.

For each scenario this script makes a fresh LiveKit room, joins it as a fake caller, and asks
LiveKit to send the receptionist in (an explicit agent dispatch). The caller's lines are spoken
with LiveKit Inference voices, the same way scripts/voice_samples.py records samples. Both sides
are recorded, the receptionist's words and what it heard are collected from its transcription
stream, and every call is checked and written to a report.

Run by .github/workflows/call-test.yml. Needs LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET.

  python scripts/call_test.py OUT_DIR --agent-name hajib-call-test-123 [--scenarios en_hours,ar_salam]
  python scripts/call_test.py OUT_DIR --target deployed --test-number +1555...

Which organization answers: see docs/call-test.md. In short, a worker started with
HAJIB_DEMO_MODE=1 answers as the fictional Demo Org A; the deployed receptionist only answers for
a number the owner listed in its HAJIB_TEST_NUMBERS setting, otherwise callers hear the neutral
fallback and the "answered" check fails.

Nothing here dials a phone number or sends a message.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import sys
import time
import uuid
from array import array
from datetime import datetime, timezone
from pathlib import Path

import aiohttp
from livekit import api, rtc
from livekit.agents import inference

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from calltest.audio import FRAME_MS, JOIN_GAP, RATE, SPEECH_RMS, Timeline, frame_levels, speech_spans, to_mono, write_wav  # noqa: E402
from calltest.checks import CallerLine, CallRecord, Heard, evaluate  # noqa: E402
from calltest.report import build_report, scenario_result, to_markdown  # noqa: E402
from calltest.scenarios import Interrupt, Say, Scenario, Silence, pick  # noqa: E402
from hajib_agent.voices import VOICES, language_code  # noqa: E402

DEPLOYED_AGENT = "hajib-receptionist"  # the name agent.py registers with, see DEPLOY.md
CALLER_IDENTITY = "call-test-caller"
CALLER_VOICES = {"en": "blake", "ar": "rakan"}  # not the receptionist's default voice, so the two are easy to tell apart
# Other languages: an ElevenLabs v4 Turbo voice when ELEVEN_API_KEY is set (every language), else
# LiveKit's Cartesia Sonic 3, which lists Spanish, French, Turkish and Hindi (docs.livekit.io, read
# 2026-12-25) but not Urdu, Persian or Somali. Without a voice for a language its test is skipped.
ELEVEN_CALLER_VOICE = "christian"
CARTESIA_CALLER = ("cartesia/sonic-3", "a167e0f3-df7e-4d52-a9c3-f949145efdab")
CARTESIA_LANGUAGES = {"es", "fr", "tr", "hi"}


def caller_voice_for(language: str) -> str | None:
    """"blake"/"rakan", "eleven", "cartesia", or None when no voice can say this language."""
    if language in CALLER_VOICES:
        return CALLER_VOICES[language]
    if (os.environ.get("ELEVEN_API_KEY") or "").strip():
        return "eleven"
    return "cartesia" if language in CARTESIA_LANGUAGES else None


async def synthesize_other(session: aiohttp.ClientSession, kind: str, language: str, text: str) -> array:
    """A caller line in a language beyond English and Arabic."""
    if kind == "eleven":
        from livekit.plugins import elevenlabs

        model, voice = VOICES[ELEVEN_CALLER_VOICE]
        tts = elevenlabs.TTS(voice_id=voice, model=model.split("/", 1)[1], language=language, http_session=session)
    else:
        tts = inference.TTS(model=CARTESIA_CALLER[0], voice=CARTESIA_CALLER[1], language=language, http_session=session)
    return await _render(tts, text)

TOPIC_TRANSCRIPTION = "lk.transcription"  # livekit.agents.types, 1.9.1
ATTR_FINAL = "lk.transcription_final"
ATTR_SEGMENT = "lk.segment_id"
ATTR_TRACK = "lk.transcribed_track_id"
ATTR_STATE = "lk.agent.state"

JOIN_SECONDS = 30.0  # how long to wait for the receptionist to join
REPLY_WAIT = 20.0  # how long to wait for any reply before carrying on with the script
QUIET = 1.5  # this much quiet after the receptionist spoke means it has finished
TAIL = 3.0  # keep recording a little after the last reply
CALL_LIMIT = 240.0  # a test call never runs longer than this


async def synthesize(session: aiohttp.ClientSession, voice_name: str, language: str, text: str) -> array:
    """The caller's line as 16-bit mono samples at RATE."""
    model, voice = VOICES[voice_name]
    code = language_code(model, language)
    tts = inference.TTS(model=model, voice=voice, http_session=session, **({"language": code} if code else {}))
    return await _render(tts, text)


async def _render(tts, text: str) -> array:
    frames = []
    try:
        async with tts.synthesize(text) as stream:
            async for ev in stream:
                frames.append(ev.frame)
    finally:
        await tts.aclose()
    if not frames:
        raise RuntimeError(f"no audio for the caller line {text!r}")
    frame = rtc.combine_audio_frames(frames)
    mono = to_mono(frame.data, frame.num_channels)
    if frame.sample_rate == RATE:
        return mono
    resampler = rtc.AudioResampler(frame.sample_rate, RATE, num_channels=1)
    out = array("h")
    for f in [*resampler.push(bytearray(mono.tobytes())), *resampler.flush()]:
        out.extend(array("h", bytes(f.data)))
    return out


def _rms(samples: array) -> float:
    return math.sqrt(sum(s * s for s in samples) / len(samples)) if samples else 0.0


class TestCall:
    """One test call: the fake caller's side of the room."""

    def __init__(self, record: CallRecord) -> None:
        self.record = record
        self.room = rtc.Room()
        self.source = rtc.AudioSource(RATE, 1, queue_size_ms=100)
        self.caller = Timeline()
        self.agent = Timeline()
        self.t0 = time.monotonic()
        self.closed = False
        self.agent_identity: str | None = None
        self.track_sid: str | None = None  # the caller's published audio track
        self.last_loud: float | None = None  # last time the receptionist made a sound
        self.talk_started: float | None = None  # start of its current stretch of talking
        self._line: array | None = None
        self._pos = 0
        self._line_queued = asyncio.Event()
        self._segments: dict[tuple[str, str], dict] = {}
        self._tasks: list[asyncio.Task] = []
        self._text_tasks: list[asyncio.Task] = []
        self.left = asyncio.Event()

    def now(self) -> float:
        return time.monotonic() - self.t0

    # --- room events ---------------------------------------------------------------------------

    def _is_agent(self, participant: rtc.RemoteParticipant) -> bool:
        return participant.kind == rtc.ParticipantKind.PARTICIPANT_KIND_AGENT

    def _on_connected(self, participant: rtc.RemoteParticipant) -> None:
        if self._is_agent(participant) and self.agent_identity is None:
            self.agent_identity = participant.identity
            self.record.agent_joined = round(self.now(), 2)

    def _on_left(self, participant: rtc.RemoteParticipant) -> None:
        if participant.identity == self.agent_identity and self.record.ended is None:
            self.record.ended = round(self.now(), 2)
            self.left.set()

    def _on_room_closed(self, *_args) -> None:
        if self.record.ended is None and not self.closed:
            self.record.ended = round(self.now(), 2)
        self.left.set()

    def _on_attributes(self, changed: dict[str, str], participant: rtc.Participant) -> None:
        if participant.identity == self.agent_identity and ATTR_STATE in changed:
            self.record.states.append((round(self.now(), 2), changed[ATTR_STATE]))

    def _on_track(self, track: rtc.Track, _pub, participant: rtc.RemoteParticipant) -> None:
        if track.kind == rtc.TrackKind.KIND_AUDIO and self._is_agent(participant):
            self._tasks.append(asyncio.create_task(self._listen(track)))

    async def _listen(self, track: rtc.Track) -> None:
        stream = rtc.AudioStream.from_track(track=track, sample_rate=RATE, num_channels=1)
        try:
            async for ev in stream:
                t = self.now()
                samples = array("h", bytes(ev.frame.data))
                self.agent.add(t, samples)
                if _rms(samples) >= SPEECH_RMS:
                    if self.last_loud is None or t - self.last_loud > JOIN_GAP:
                        self.talk_started = t
                    self.last_loud = t
        finally:
            await stream.aclose()

    def _on_text(self, reader: rtc.TextStreamReader, identity: str) -> None:
        self._text_tasks.append(asyncio.create_task(self._read_text(reader, identity, self.now())))

    async def _read_text(self, reader: rtc.TextStreamReader, identity: str, t: float) -> None:
        text = await reader.read_all()
        attrs = reader.info.attributes or {}
        # The receptionist publishes both sides: the caller's words carry the caller's identity
        # and the id of the caller's audio track.
        mine = identity == CALLER_IDENTITY or (self.track_sid and attrs.get(ATTR_TRACK) == self.track_sid)
        who = "caller" if mine else "agent"
        key = (who, attrs.get(ATTR_SEGMENT) or reader.info.stream_id)
        seg = self._segments.setdefault(key, {"t": t, "text": "", "final": False})
        seg["text"] = text or seg["text"]
        seg["final"] = seg["final"] or attrs.get(ATTR_FINAL) == "true"

    # --- the caller's microphone ---------------------------------------------------------------

    async def _mic(self) -> None:
        """Feed the line without a break: the current caller line, or silence, 10 ms at a time."""
        step = RATE * FRAME_MS // 1000
        silence = array("h", bytes(2 * step))
        while not self.closed:
            if self._line is not None:
                chunk = self._line[self._pos : self._pos + step]
                self._pos += step
                if len(chunk) < step:
                    chunk.extend(silence[: step - len(chunk)])
                if self._pos >= len(self._line):
                    self._line = None
                    self._line_queued.set()
            else:
                chunk = silence
            self.caller.add(self.now(), chunk)
            await self.source.capture_frame(rtc.AudioFrame(chunk.tobytes(), RATE, 1, step))

    async def say(self, text: str, samples: array, interrupt: bool = False) -> None:
        started = self.now()
        self._line_queued.clear()
        self._pos = 0
        self._line = samples
        await self._line_queued.wait()
        ended = self.now() + self.source.queued_duration  # when the last of it leaves the line
        await asyncio.sleep(self.source.queued_duration)
        self.record.caller_lines.append(CallerLine(text, round(started, 2), round(ended, 2), interrupt))

    # --- waiting on the receptionist -----------------------------------------------------------

    async def wait_for_reply(self, since: float, timeout: float = REPLY_WAIT) -> bool:
        """Wait until the receptionist has said something after `since` and then gone quiet."""
        deadline = self.now() + timeout
        while self.now() < deadline and not self.left.is_set():
            if self.last_loud is not None and self.last_loud >= since and self.now() - self.last_loud >= QUIET:
                return True
            await asyncio.sleep(0.05)
        return False

    async def wait_for_talking(self, since: float, timeout: float = REPLY_WAIT) -> bool:
        deadline = self.now() + timeout
        while self.now() < deadline and not self.left.is_set():
            if self.talk_started is not None and self.talk_started >= since and self.last_loud and self.now() - self.last_loud < 0.3:
                return True
            await asyncio.sleep(0.05)
        return False

    # --- the call ------------------------------------------------------------------------------

    async def connect(self, url: str, token: str) -> None:
        self.room.on("participant_connected", self._on_connected)
        self.room.on("participant_disconnected", self._on_left)
        self.room.on("participant_attributes_changed", self._on_attributes)
        self.room.on("track_subscribed", self._on_track)
        self.room.on("disconnected", self._on_room_closed)
        self.room.register_text_stream_handler(TOPIC_TRANSCRIPTION, self._on_text)
        await self.room.connect(url, token)
        self.t0 = time.monotonic()
        track = rtc.LocalAudioTrack.create_audio_track("caller", self.source)
        publication = await self.room.local_participant.publish_track(
            track, rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
        )
        self.track_sid = publication.sid
        self._tasks.append(asyncio.create_task(self._mic()))

    async def play(self, scenario: Scenario, audio: dict[str, array]) -> None:
        deadline = self.now() + JOIN_SECONDS
        while self.agent_identity is None and self.now() < deadline:
            await asyncio.sleep(0.1)
        if self.agent_identity is None:
            raise RuntimeError(f"the receptionist did not join within {JOIN_SECONDS:.0f} s")
        await self.wait_for_reply(self.record.agent_joined or 0.0)  # the greeting
        last = self.now()
        steps = scenario.steps
        for i, step in enumerate(steps):
            if self.left.is_set():
                break
            if isinstance(step, Silence):
                end = self.now() + step.seconds
                while self.now() < end and not self.left.is_set():
                    await asyncio.sleep(0.1)
            elif isinstance(step, Interrupt):
                if await self.wait_for_talking(last):
                    await asyncio.sleep(step.after)
                await self.say(step.text, audio[step.text], interrupt=True)
                last = self.now()
                await self.wait_for_reply(last)
            else:
                await self.say(step.text, audio[step.text])
                last = self.now()
                next_step = steps[i + 1] if i + 1 < len(steps) else None
                if not isinstance(next_step, Interrupt):  # an interrupt cuts in, it does not wait
                    await self.wait_for_reply(last)
        await asyncio.sleep(TAIL)

    async def close(self) -> None:
        self.closed = True
        pending = [t for t in self._text_tasks if not t.done()]
        if pending:  # let words still arriving finish before hanging up
            await asyncio.wait(pending, timeout=2.0)
        tasks = self._tasks + self._text_tasks
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        try:
            await self.room.disconnect()
        except Exception:
            pass
        self._finish()

    def _finish(self) -> None:
        """Turn the collected pieces into the call record."""
        self.record.agent_speech = speech_spans(frame_levels(self.agent.samples))
        for (who, _), seg in sorted(self._segments.items(), key=lambda kv: kv[1]["t"]):
            text = seg["text"].strip()
            if not text:
                continue
            if who == "caller":
                if seg["final"]:
                    self.record.caller_heard.append(Heard(round(seg["t"], 2), text))
            else:
                self.record.agent_text.append(Heard(round(seg["t"], 2), text))


async def run_scenario(
    lk: api.LiveKitAPI, url: str, key: str, secret: str, scenario: Scenario, audio: dict[str, array],
    run_id: str, agent_name: str, test_number: str | None, out_dir: Path,
) -> dict:
    record = CallRecord(scenario.id)
    room_name = f"call-test-{run_id}-{scenario.id}"
    call: TestCall | None = None
    try:
        await lk.room.create_room(api.CreateRoomRequest(name=room_name, empty_timeout=30))
        token = (
            api.AccessToken(key, secret)
            .with_identity(CALLER_IDENTITY)
            .with_name("Test caller")
            .with_grants(api.VideoGrants(room_join=True, room=room_name))
            .to_jwt()
        )
        call = TestCall(record)
        await call.connect(url, token)
        metadata = {"call_test": True, **({"dialed_number": test_number} if test_number else {})}
        await lk.agent_dispatch.create_dispatch(
            api.CreateAgentDispatchRequest(agent_name=agent_name, room=room_name, metadata=json.dumps(metadata))
        )
        await asyncio.wait_for(call.play(scenario, audio), timeout=CALL_LIMIT)
    except Exception as e:  # keep going: one broken call should not stop the rest
        record.error = f"{type(e).__name__}: {e}"
    finally:
        if call is not None:
            await call.close()
        try:
            await lk.room.delete_room(api.DeleteRoomRequest(room=room_name))
        except Exception:
            pass

    wav = None
    if call is not None and (call.caller.samples or call.agent.samples):
        wav = f"{scenario.id}/call.wav"
        write_wav(out_dir / wav, [call.caller.samples, call.agent.samples])
    checks = evaluate(scenario, record)
    result = scenario_result(scenario, record, checks, wav)
    (out_dir / scenario.id).mkdir(parents=True, exist_ok=True)
    (out_dir / scenario.id / "result.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")
    print(f"{'PASS' if result['passed'] else 'FAIL'} {scenario.id}", flush=True)
    for c in checks:
        print(f"    {'ok  ' if c.passed else 'FAIL'} {c.name}: {c.detail}", flush=True)
    return result


async def main(args: argparse.Namespace) -> int:
    url = os.environ.get("LIVEKIT_URL", "")
    key = os.environ.get("LIVEKIT_API_KEY", "")
    secret = os.environ.get("LIVEKIT_API_SECRET", "")
    if not (url and key and secret):
        print("Set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET first.", file=sys.stderr)
        return 2
    scenarios = pick(args.scenarios)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    run_id = args.run_id or uuid.uuid4().hex[:8]
    if args.target == "deployed" and not args.test_number:
        print("No --test-number: the deployed receptionist will answer with the neutral fallback.", file=sys.stderr)

    skipped = [s.id for s in scenarios if caller_voice_for(s.language) is None]
    if skipped:
        print(
            f"::warning::Skipped {', '.join(skipped)}: no caller voice for that language. "
            "Add the repository secret ELEVEN_API_KEY to test every language.",
            file=sys.stderr,
        )
        scenarios = [s for s in scenarios if s.id not in skipped]

    async with aiohttp.ClientSession() as session:
        audio: dict[str, array] = {}
        for scenario in scenarios:
            for line in scenario.lines:
                if line.text not in audio:
                    kind = caller_voice_for(scenario.language)
                    if kind in ("eleven", "cartesia"):
                        audio[line.text] = await synthesize_other(session, kind, scenario.language, line.text)
                    else:
                        audio[line.text] = await synthesize(session, kind, scenario.language, line.text)
        lk = api.LiveKitAPI(url, key, secret, session=session)
        started = datetime.now(timezone.utc).isoformat(timespec="seconds")
        results = []
        for scenario in scenarios:
            results.append(
                await run_scenario(lk, url, key, secret, scenario, audio, run_id, args.agent_name, args.test_number, out_dir)
            )

    run = {"id": run_id, "target": args.target, "agent_name": args.agent_name, "started": started, "caller_voices": CALLER_VOICES}
    report = build_report(run, results)
    (out_dir / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    (out_dir / "report.md").write_text(to_markdown(report))
    print(f"{report['summary']['passed']} of {report['summary']['scenarios']} scenarios passed. Report: {out_dir / 'report.md'}")
    return 0 if report["summary"]["failed"] == 0 else 1


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("out_dir", help="folder for the report and recordings")
    p.add_argument("--target", choices=("local", "deployed"), default="local", help="a label for the report: a worker started for this test, or the deployed receptionist")
    p.add_argument("--agent-name", default=DEPLOYED_AGENT, help="the agent name to dispatch")
    p.add_argument("--test-number", default=None, help="deployed only: a number listed in the agent's HAJIB_TEST_NUMBERS")
    p.add_argument("--scenarios", default="all", help="comma separated scenario ids, or all")
    p.add_argument("--run-id", default=None)
    args = p.parse_args(argv)
    if args.target == "local" and args.agent_name == DEPLOYED_AGENT:
        p.error("--target local needs the --agent-name of the worker started for this test, not the deployed one")
    return args


if __name__ == "__main__":
    sys.exit(asyncio.run(main(parse_args())))
