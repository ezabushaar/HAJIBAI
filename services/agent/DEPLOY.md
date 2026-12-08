# Deploy the receptionist to LiveKit Cloud (run on your own computer)

1. Install the LiveKit CLI (`lk`): https://docs.livekit.io/home/cli/
2. `lk cloud auth` (opens a browser; pick project hajibai). No secret is pasted anywhere.
3. `cd services/agent`, then `cp .env.example .env` and fill in the blanks in your editor.
4. `lk agent create --secrets-file .env` (first deploy). Later: `lk agent deploy`.
5. In LiveKit Cloud, Agents should show `hajib-receptionist` as running.
6. Call +1 629 296 7244 from a phone.

Checks: the dispatch rule asks for agent name `hajib-receptionist`; the number must exist in phone_numbers.
Test calls only. No real callers until the launch gates in docs/implementation-plan.md are signed off.
