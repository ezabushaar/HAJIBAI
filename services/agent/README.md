# HAJIB agent service (Day 1)

Voice receptionist worker. Business rules are plain Python in `hajib_agent/`; only `agent.py` imports LiveKit.

## What is real and what is not

| Part | Status |
| --- | --- |
| Tenant resolution from the dialed number, neutral fallback | Built, tested |
| Business hours with dated exceptions, per-tenant time zone | Built, tested |
| Approved-only knowledge and schedules, no guessed times | Built, tested |
| Transfer resolution to approved contacts only, never caller-supplied numbers | Built, tested |
| Messages with validated callback and urgency | Built, tested |
| Data store | In-memory FIXTURES only. Supabase adapter is Day 2. |
| Carrier and transfers | None. `NoCarrierDialer` reports `not_attempted`. |
| LiveKit session (`agent.py`) | Imports cleanly against livekit-agents 1.9.1. NOT run against LiveKit Cloud (no credentials). |
| Phone behavior: turn-taking, repairs, numbers read back digit by digit, Arabic greetings | Built, tested offline. See docs/agent-quality.md |
| IMCA data | Draft and unapproved. The agent ignores it until it is published. |

## Run the tests

```
cd services/agent
python3 -m venv .venv && . .venv/bin/activate
pip install -e ".[dev]"
pytest
```

## Run the agent locally (needs LiveKit credentials and model settings)

Copy `.env.example`, fill in the values, then follow the official quickstart (`lk agent dev`). Set `HAJIB_DEMO_MODE=1` for fixture data. Recording is off.
