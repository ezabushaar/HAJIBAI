# Test calls for the voice receptionist

Scripted test calls, so every change to `services/agent` can be heard and checked before it goes
live. No phone network is used and no number is dialed: a fake caller joins a LiveKit room, asks
LiveKit to send the receptionist in, and speaks its lines with a LiveKit Inference voice. Both
sides are recorded and the replies are checked.

## What it does

For each scenario the harness:

1. Creates a fresh LiveKit room and joins it as `call-test-caller`.
2. Dispatches the receptionist into the room by agent name (LiveKit agent dispatch API).
3. Waits for the greeting, then says each scripted line once the receptionist has gone quiet (or
   while it is still talking, for the interruption scenarios). Caller voices: `blake` for English,
   `rex` (xAI, told Saudi Arabic `ar-SA`) for Arabic, from `hajib_agent/voices.py`, so they do not
   sound like the receptionist.
4. Records the receptionist's audio and the caller's audio, and collects the receptionist's words
   and what its speech-to-text heard from the transcription stream it publishes.
5. Runs the checks, writes `report.md`, `report.json`, and per scenario `result.json` and
   `call.wav` (left channel the caller, right channel the receptionist; the workflow turns these
   into MP3).

Scenarios (`services/agent/calltest/scenarios.py`):

| Id | What the caller does |
| --- | --- |
| `en_greeting` | Listens to the greeting, says hello |
| `en_hours` | Asks the opening hours |
| `en_message` | Leaves a message with callback number 317 555 0123 and confirms the read-back |
| `en_ask_person` | Asks to speak to someone at the front desk |
| `en_interrupt` | Asks a long question, then cuts in 1.5 s into the answer |
| `en_silence` | Says nothing for 75 s |
| `ar_salam` | السلام عليكم |
| `ar_hours` | هلا، وش أوقات الدوام عندكم اليوم؟ |
| `ar_message` | Leaves a message in Arabic, number said as Arabic digit words |
| `ar_ask_person` | ممكن أكلم أحد من الاستقبال؟ |
| `ar_interrupt` | Asks for an overview, then cuts in |

The callback number is in the 555-0100 to 555-0199 range kept for fiction. It is never dialed.

Automatic checks (`services/agent/calltest/checks.py`), each marked pass or fail:

| Check | Meaning |
| --- | --- |
| `answered` | An organization answered, not the neutral "we can't take your call" message |
| `reply_within` | First sound of the reply within N seconds of the end of the caller's line (greeting: of joining). 8 s for the greeting and for replies that look something up, 6 s otherwise |
| `language` | The reply's words are in the caller's language (same alphabet rule as `hajib_agent/lang.py`) |
| `says_any` | The reply contains one of a few expected words, for example "وعليكم السلام" after the salam |
| `reads_back` | The callback digits were read back in full, as digits or as English or Arabic digit words |
| `stops_within` | After the caller cuts in, the receptionist goes quiet within 2 s |
| `silence_prompt` | After the greeting and silence, it checks on the caller 20 to 45 s later |
| `ends_within` | After silence it ends the call within 70 s of the greeting |

The checks are a guide only. The recordings are kept for a person to listen to; that is the real
test. The silence bounds assume the default 30 s silence setting.

## Which organization answers

The receptionist picks the organization from the number a phone call was made to
(`hajib_agent/tenant.py`, `resolve_tenant`). A test call is not a phone call, so:

- **target `local` (default).** The workflow starts this branch's receptionist inside the GitHub job
  with `HAJIB_DEMO_MODE=1`, so it answers as the fictional **Demo Org A** from
  `hajib_agent/fixtures.py`. It registers under its own agent name
  (`hajib-call-test-<run id>-<attempt>`) using the SDK's `LIVEKIT_AGENT_NAME_OVERRIDE` setting, so
  test calls never reach the live receptionist and real calls never reach the test one. No
  database is used and no real data is read or written. This is the way to hear a change before
  it is deployed.
- **target `deployed`.** Calls the receptionist already running on LiveKit Cloud
  (`hajib-receptionist`). The dispatch carries `{"call_test": true, "dialed_number": "..."}`. The
  agent only uses that number if it is listed in its `HAJIB_TEST_NUMBERS` setting
  (`call_test_number` in `tenant.py`); otherwise it gives the neutral fallback, exactly as before
  this change, and the `answered` check fails. A real phone call (SIP) is never affected.

## How to turn it on

1. The repository secrets `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` must exist (the same ones as
   "Deploy voice agent" and "Record voice samples").
2. GitHub, Actions, "Test calls", Run workflow. Pick the branch to test, target `local`, and
   `all` or a list of scenario ids such as `en_hours,ar_salam`. To test a branch that is not the
   default branch: `gh workflow run call-test.yml --ref <branch>` (the workflow file must be on
   that branch).
3. When it finishes, open the run: the summary shows the report, and the artifact
   `call-test-<run id>` holds `report.md`, `report.json`, the MP3s and `worker.log`.

For target `deployed` (optional, owner steps):

1. Create a clearly labeled test organization (for example "HAJIB Test Org") with a published
   greeting and a test number routed to it. Never use a customer's organization or number.
2. Add `HAJIB_TEST_NUMBERS=<that number>` to the agent's secrets (the `SECRET_LIST` secret, see
   `services/agent/DEPLOY.md`) and deploy.
3. Run the workflow with target `deployed` and that number, or save it once as the repository
   variable `CALL_TEST_NUMBER`.

A deployed test call behaves like a real call for that test organization: it is logged in its call
history, and a message left in `en_message` or `ar_message` is saved to its messages, with any
staff notifications that would follow.

From your own computer: `cd services/agent`, set `LIVEKIT_URL`, `LIVEKIT_API_KEY`,
`LIVEKIT_API_SECRET`, start a demo worker with `HAJIB_DEMO_MODE=1 LIVEKIT_AGENT_NAME_OVERRIDE=my-test
HAJIB_STT_MODEL=... HAJIB_LLM_MODEL=... HAJIB_TTS_MODEL=... python -m hajib_agent.agent start`, then
`python scripts/call_test.py out --agent-name my-test`.

## Cost

Each run uses LiveKit Cloud minutes and LiveKit Inference speech-to-text, language model and voice
for every scenario (about 11 short calls, roughly 6 to 8 minutes in all). It only runs by hand.

## Files

- `services/agent/scripts/call_test.py`: the fake caller (network part)
- `services/agent/calltest/`: scenarios, checks, audio helpers and the report (no network)
- `services/agent/tests/test_call_test.py`: tests for all of the above that need no network
- `services/agent/hajib_agent/tenant.py` `call_test_number`, used in `agent.py`
- `.github/workflows/call-test.yml`: manual workflow, never on push
- `services/agent/pyproject.toml`: only `hajib_agent` is installed, so `calltest` never ends up in
  the agent image
- `.github/workflows/deploy-agent.yml`: changes to `scripts/` and `calltest/` no longer trigger a
  deploy, since neither is part of the agent image

## Not verified

- Nothing here has been run against LiveKit Cloud: no keys were available while writing it. Every
  SDK name was checked against the installed livekit-agents 1.9.1, livekit (rtc) 1.2.1 and
  livekit-api 2.0.1 source, and the offline parts are tested, but the first real run may need
  fixes.
- That the transcription stream's sender identity is the caller for the caller's words (a second
  rule, the transcribed track id, is used as a backup).
- That the receptionist's audio arrives as a steady stream of frames; the timeline places frames by
  arrival time either way.
- The loudness level used to tell speech from silence (RMS 300) and the timing limits are first
  guesses, to be tuned on the first real recordings.
- That `python -m livekit.agents download-files` is needed or enough for the worker in the job.
- That a demo worker in the job registers and takes the dispatch within the waits used (90 s to
  register, 30 s to join).
- Whether the speech-to-text understands the synthesized Saudi Arabic caller well; the report shows
  what it heard next to what the caller said.
- The `deployed` target, `HAJIB_TEST_NUMBERS` and `call_test_number` on the live agent.

## Language tests

The scenario list `languages` runs one call per language beyond English and Arabic: Spanish,
French, Turkish, Urdu, Hindi, Persian and Somali (`lang_es` ... `lang_so`). Each asks one
masjid question straight after the greeting and checks that the answer comes in time and in the
caller's language. Run them against the deployed receptionist so the real voice and listener are
tested: set the agent's test number once with the "Agent test numbers" workflow, then "Test
calls" with target `deployed`, the same number, and scenarios `languages`.

Caller voices: Spanish, French, Turkish and Hindi work with the LiveKit keys alone. Urdu, Persian
and Somali need the repository secret `ELEVEN_API_KEY`; without it those three are skipped with a
warning.
