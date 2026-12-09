"""Record a short sample of every voice on offer, in English and Arabic, for the play buttons.

Run by .github/workflows/voice-samples.yml with the LiveKit keys. Writes WAV files next to a
manifest; the workflow turns them into small MP3s. A sample is only recorded again when its
voice or its words change.
"""
from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

import aiohttp
from livekit import rtc
from livekit.agents import inference

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from hajib_agent.voices import VOICES, language_code  # noqa: E402

LINES = {
    "en": "Thank you for calling. I'm the AI receptionist. How can I help you today?",
    "ar": "شكراً لاتصالك. أنا موظف الاستقبال الآلي. كيف أقدر أساعدك اليوم؟",
}


async def record(session: aiohttp.ClientSession, model: str, voice: str, language: str, text: str) -> bytes:
    code = language_code(model, language)
    options = {"language": code} if code else {}  # a model that does not list the language is not told it
    tts = inference.TTS(model=model, voice=voice, http_session=session, **options)
    frames = []
    async with tts.synthesize(text) as stream:
        async for ev in stream:
            frames.append(ev.frame)
    await tts.aclose()
    if not frames:
        raise RuntimeError(f"no audio for {model} {voice} {language}")
    return rtc.combine_audio_frames(frames).to_wav_bytes()


async def main(out_dir: Path) -> int:
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = out_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    failed = 0
    async with aiohttp.ClientSession() as session:
        for name, (model, voice) in VOICES.items():
            for language, text in LINES.items():
                key = f"{name}-{language}"
                want = {"model": model, "voice": voice, "text": text}
                if manifest.get(key) == want and (out_dir / f"{key}.mp3").exists():
                    continue
                try:
                    wav = await record(session, model, voice, language, text)
                except Exception as e:  # keep going: one voice failing should not stop the rest
                    print(f"FAILED {key}: {e}", file=sys.stderr)
                    failed += 1
                    continue
                (out_dir / f"{key}.wav").write_bytes(wav)
                manifest[key] = want
                print(f"recorded {key} ({len(wav)} bytes)")
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main(Path(sys.argv[1]))))
