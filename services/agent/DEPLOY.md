# Deploy the voice agent to LiveKit Cloud

The agent is deployed by a GitHub workflow, so it works from any device with a browser. You paste
three secrets into GitHub once. Nothing is typed into a chat and nothing is stored in the code.

## One-time setup

1. LiveKit Cloud, project hajibai, Settings, API keys: create a new key. Keep the page open, the
   secret is shown once.
2. Supabase, project hajibai, Settings, API keys: copy the secret key (starts with `sb_secret_`).
   Not the publishable key. That one is public and cannot read what the agent needs.
3. GitHub, this repository, Settings, Secrets and variables, Actions, New repository secret. Add:

   | Name | Value |
   | --- | --- |
   | `LIVEKIT_API_KEY` | the key from step 1 |
   | `LIVEKIT_API_SECRET` | the secret from step 1 |
   | `SUPABASE_SERVICE_ROLE_KEY` | the secret key from step 2, on its own |

4. GitHub, Actions tab, "Deploy voice agent", Run workflow. A push that changes `services/agent/`
   does the same thing.

The first run creates the agent, deploys it, and saves its id in `services/agent/livekit.toml`.
After that, every push that changes `services/agent/` deploys a new version by itself.

The project address (`wss://hajibai-m5dp93jv.livekit.cloud`) is not a secret and is written in the
workflow file. To point at another project, add a `LIVEKIT_URL` secret or variable.

## Check it worked

- LiveKit Cloud, Agents: `hajib-receptionist` shows as running.
- Call the test line. The dispatch rule sends the call to the agent named `hajib-receptionist`.
- The receptionist only answers for an organization that has a published greeting and is in good
  billing standing. Otherwise callers hear a short neutral message.

## Models

`HAJIB_STT_MODEL`, `HAJIB_LLM_MODEL` and `HAJIB_TTS_MODEL` have TEST defaults in the Dockerfile so a
first call can be made. They are not approved: Arabic quality is untested. To change one, replace
the `SUPABASE_SERVICE_ROLE_KEY` secret with a `SECRET_LIST` secret that carries everything, comma
separated, for example `SUPABASE_SERVICE_ROLE_KEY=...,HAJIB_STT_MODEL=...`.

## From your own computer instead

`lk cloud auth`, then in `services/agent`: copy `.env.example` to `.env`, fill it in, and run
`lk agent create --secrets-file .env`. Later versions: `lk agent deploy`.

Test calls only. No real callers until the launch gates in docs/implementation-plan.md are signed off.
