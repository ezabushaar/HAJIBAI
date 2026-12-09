# Voice agent quality on phone calls

What changed in `services/agent` to make the receptionist better on a real phone line, why, and how
each choice was checked. Branch `agent/agent-quality`. Nothing here has been heard on a live call yet:
see "Not verified" at the end.

## Summary

| Area | Change | Where |
| --- | --- | --- |
| Turn-taking | Phone settings pinned: endpointing 0.5 to 3.0 s, interruptions need 0.5 s of speech, false interruptions resume after 2 s, preemptive replies on | `hajib_agent/speech.py` `PHONE_TURN_HANDLING` |
| Turn detector | Left on the SDK default (LiveKit turn detector, Arabic listed) on purpose | `speech.py`, test `test_turn_detection_is_left_to_the_sdk_default` |
| Repairs | When the caller spoke but nothing was transcribed for 3 s, the receptionist asks them to say it again, in their language. Sounds under 0.6 s are ignored as line noise | `agent.py` `_not_heard`, `speech.py` |
| Short spoken replies | New "How you talk on the phone" block: one or two sentences, one question at a time, no lists or markdown, everyday times | `hajib_agent/prompt.py` `PHONE_STYLE` |
| Interruptions in the prompt | Stop and answer what the caller said; do not restart the sentence; "mm-hm" means keep going | `PHONE_STYLE` |
| Callers repeating themselves | Apologize briefly, use what they gave, do not ask again; after two failed tries offer a message or a person | `PHONE_STYLE` |
| Numbers digit by digit | New `check_callback` tool returns `read_back_en` and `read_back_ar`: every digit as a word, in groups of three with a last group of four, never a group of one. The model reads it back and asks if it is right before `create_message` | `tools.py`, `speech.py`, `agent.py` |
| Arabic digits | `٠١٢٣٤٥٦٧٨٩` and `۰۱۲۳۴۵۶۷۸۹` are turned into 0 to 9 before checking. Before this, a number written by Arabic speech-to-text was rejected by `create_message` | `speech.ascii_digits`, `tools.py` |
| Arabic greetings and dialects | Answer "السلام عليكم" with "وعليكم السلام" first; reply in the caller's own dialect when understood well, otherwise simple Modern Standard Arabic; never use "إن شاء الله" to promise a time | `PHONE_STYLE` |
| System lines in Arabic | "Are you still there?", the time-limit warning, the default goodbye and the new repeat line are said in the caller's language. An owner-written goodbye is still used as written | `speech.PHRASES`, `calls.goodbye_for` |
| Speech-to-text hints | The organization's name is passed as a keyterm, so it is heard right when the caller says it | `agent.session_options` |

## Safety rules

`SAFETY_RULES` in `prompt.py` is unchanged, word for word. A test (`test_safety_rules_are_unchanged_word_for_word`)
holds a copy of every line and fails if any line is changed, dropped or reordered. The new phone block is
placed after the safety rules and before any owner-written text, and a test checks that it contains no
loosening wording. The new `check_callback` tool only reads and formats: it saves nothing and dials nothing.

## How the SDK arguments were checked

Every name was read from livekit-agents 1.9.1 as installed by `pip install -e ".[dev]"`, not from memory:

- `AgentSession.__init__` parameters `turn_handling`, `transcription_timeout`, `stt_context_options`,
  `user_away_timeout`: `livekit/agents/voice/agent_session.py`.
- `TurnHandlingOptions`, `EndpointingOptions` (`mode`, `min_delay`, `max_delay`), `InterruptionOptions`
  (`enabled`, `min_duration`, `false_interruption_timeout`, `resume_false_interruption`,
  `discard_audio_if_uninterruptible`), `PreemptiveGenerationOptions` (`enabled`, `preemptive_tts`):
  `livekit/agents/voice/turn.py`. The values chosen equal the 1.9.1 defaults; they are pinned so an
  upgrade cannot change call behavior silently.
- When nothing is passed, 1.9.1 creates `inference.VAD(model="silero")` and `inference.TurnDetector()`
  (`agent_session.py`) and turns on adaptive interruption on LiveKit Cloud (`agent_activity.py`).
  The turn detector's local thresholds include `ar` and `en` (`livekit.local_inference.EOT_THRESHOLDS`).
- `STTContextOptions.keyterms`: `livekit/agents/voice/keyterm_detection.py`.
- Event `user_transcription_timeout` and `UserTranscriptionTimeoutEvent.speech_duration`:
  `livekit/agents/voice/events.py`. `AgentSession.agent_state` values: same file.

The tests do more than compare names: `test_agent_session_accepts_the_options` builds a real
`AgentSession` offline with the exact options and reads them back from `session.options`.

## Sources

LiveKit, turn-taking and interruptions:

- Turn detection and interruptions overview: https://docs.livekit.io/agents/logic/turns/
- Turn-taking tuning (telephony notes): https://docs.livekit.io/agents/logic/turns/tuning/
- Turn handling options reference: https://docs.livekit.io/reference/agents/turn-handling-options/
- Adaptive interruption handling (needs VAD and LiveKit Cloud or dev mode): https://docs.livekit.io/agents/logic/turns/adaptive-interruption-handling/
- Turn detector model: https://docs.livekit.io/agents/logic-structure/turns/turn-detector/
- LiveKit blog, turn detection and interruption handling: https://livekit.com/blog/turn-detection-and-interruption-handling

Numbers and spoken details:

- AssemblyAI, pronouncing numbers, emails and names in voice agents (read digits singly, pause between groups): https://www.assemblyai.com/blog/voice-agent-pronunciation-numbers-emails-names
- Retell AI prompt guide (consistent number formats in the prompt): https://docs.retellai.com/build/prompt.md
- Vapi community thread on capturing phone numbers (read back, re-ask on error): https://support.vapi.ai/t/23135478/my-number-is
- Genesys community thread on phone number slots (numbers read as one integer confuse callers): https://community.genesys.com/discussion/slot-for-telephone-number

Arabic on the phone:

- Speechmatics, callers do not arrive labeled by dialect: https://www.speechmatics.com/company/articles-and-news/your-voice-agent-speaks-perfect-arabic-thats-the-problem
- Telnyx, error rates rise on real dialect audio; test on your own recordings: https://telnyx.com/resources/gcc-contact-centers-ai-first
- Edesy, Arabic voice assistant guide ("السلام عليكم" as the standard opening): https://edesy.in/ai-voice-assistant/blog/arabic-ai-voice-assistant-guide
- Arab News, why voice AI fails in MENA markets: https://www.arabnews.com/corporate-and-sponsored-content/the-arabic-gap-why-most-voice-ai-fails-in-mena-markets-2638064

These pages were found and read through web search on 2026-12-09. Several are vendor writing, so they
are used for practice, not as standards. For every LiveKit name, the installed package is the authority.

## Not verified

- No live call. All of this is checked by unit tests and by building an `AgentSession` offline. A test
  call in English and one in Arabic is needed before this branch is merged into `week1-tenant-api`,
  which deploys to the live agent.
- Arabic speech-to-text. The TEST model `deepgram/nova-3:multi` may not cover Arabic: the SDK's own
  `STTLanguages` list (`inference/stt.py`) does not include `ar`. If Arabic callers come out as English
  or as nothing, the new repeat line will fire, but the fix is the model bake-off, not code.
- The 3 s transcription timeout and 0.6 s noise floor are first guesses. Check them on calls from a
  noisy line and adjust in `speech.py`.
- On inbound calls the SDK ignores barge-in for the first 3 s of agent speech (`aec_warmup_duration`
  default). Kept as is; worth watching on the greeting.
- The Arabic phrases are near-standard Arabic with a light spoken touch. A native speaker should read them.
