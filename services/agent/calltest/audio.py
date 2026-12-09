"""Plain audio helpers for the test calls: a timeline per side of the call, finding when the
receptionist was talking, and writing WAV files. 16-bit mono samples throughout. No network.
"""
from __future__ import annotations

import math
import wave
from array import array
from pathlib import Path

RATE = 48000  # every side of a test call is kept at this rate
FRAME_MS = 10

# A 10 ms frame louder than this (16-bit RMS) counts as sound. Silence on a clean line is near 0;
# quiet speech is in the hundreds.
SPEECH_RMS = 300.0
# Pauses shorter than this inside one reply are part of the reply.
JOIN_GAP = 0.6
# Blips shorter than this are clicks, not speech.
MIN_SPEECH = 0.15
# Frames that arrive this late after the last one leave a gap of silence in the timeline.
LATE = 0.2


class Timeline:
    """One side of the call as a single run of samples, placed by when each frame arrived.

    Frames that arrive back to back are joined end to end, so jitter does not tear the audio.
    A frame that arrives clearly later than the end so far is placed at its arrival time, with
    silence before it, so pauses on the line stay pauses in the recording.
    """

    def __init__(self, rate: int = RATE) -> None:
        self.rate = rate
        self.samples = array("h")

    def add(self, t: float, samples: array | bytes | memoryview) -> None:
        chunk = samples if isinstance(samples, array) else array("h", bytes(samples))
        at = int(t * self.rate)
        if at > len(self.samples) + int(LATE * self.rate):
            self.samples.extend(array("h", bytes(2 * (at - len(self.samples)))))
        self.samples.extend(chunk)

    @property
    def seconds(self) -> float:
        return len(self.samples) / self.rate


def frame_levels(samples: array, rate: int = RATE, frame_ms: int = FRAME_MS) -> list[tuple[float, float]]:
    """(start time, RMS) for each short frame."""
    step = max(1, rate * frame_ms // 1000)
    out = []
    for i in range(0, len(samples), step):
        chunk = samples[i : i + step]
        rms = math.sqrt(sum(s * s for s in chunk) / len(chunk)) if chunk else 0.0
        out.append((i / rate, rms))
    return out


def speech_spans(
    levels: list[tuple[float, float]],
    threshold: float = SPEECH_RMS,
    join_gap: float = JOIN_GAP,
    min_len: float = MIN_SPEECH,
    frame: float = FRAME_MS / 1000,
) -> list[tuple[float, float]]:
    """(start, end) of each stretch of sound, with short pauses joined and clicks dropped."""
    spans: list[list[float]] = []
    for t, rms in levels:
        if rms < threshold:
            continue
        if spans and t - spans[-1][1] <= join_gap:
            spans[-1][1] = t + frame
        else:
            spans.append([t, t + frame])
    return [(round(s, 2), round(e, 2)) for s, e in spans if e - s >= min_len]


def to_mono(data: bytes | memoryview, channels: int) -> array:
    """16-bit samples, averaged down to one channel."""
    samples = array("h", bytes(data))
    if channels <= 1:
        return samples
    return array("h", (int(sum(samples[i : i + channels]) / channels) for i in range(0, len(samples), channels)))


def write_wav(path: Path, sides: list[array], rate: int = RATE) -> None:
    """One channel per side, padded with silence to the same length. Left is the caller."""
    length = max((len(s) for s in sides), default=0)
    padded = [s + array("h", bytes(2 * (length - len(s)))) for s in sides]
    if len(padded) == 1:
        frames = padded[0]
    else:
        frames = array("h", bytes(2 * length * len(padded)))
        for ch, side in enumerate(padded):
            frames[ch :: len(padded)] = side
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(max(1, len(padded)))
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(frames.tobytes())
