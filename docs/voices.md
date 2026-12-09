# Voices

The voices a customer can pick in Settings. Each one is served through LiveKit Inference, so no
separate provider key is needed. Every id below is copied from docs.livekit.io; none is made up.

Read on 2026-12-09:

- TTS overview, model list and suggested voices: https://docs.livekit.io/agents/models/tts.md
- Cartesia: https://docs.livekit.io/agents/models/tts/cartesia.md
- Inworld: https://docs.livekit.io/agents/models/tts/inworld.md
- Gradium: https://docs.livekit.io/agents/models/tts/gradium.md
- SpaceXAI (xAI): https://docs.livekit.io/agents/models/tts/spacexai.md
- Rime: https://docs.livekit.io/agents/models/tts/rime.md
- Fish Audio: https://docs.livekit.io/agents/models/tts/fishaudio.md

The same list lives in two places, and `test/voices.test.ts` keeps them equal:

- `services/agent/hajib_agent/voices.py`: short name to (model, voice id), and the language code
  each model is told (`SPEAKS`).
- `apps/dashboard/lib/core/voices.ts`: short name, display name and description.

## The list

| Short name | Model | Voice id | LiveKit's description | LiveKit's language | Source |
| --- | --- | --- | --- | --- | --- |
| jacqueline (default) | `cartesia/sonic-3` | `9626c31c-bec5-4cca-baa8-f8ba9e84c8bc` | Confident, young American adult female | `en-US` | tts.md, cartesia.md |
| blake | `cartesia/sonic-3` | `a167e0f3-df7e-4d52-a9c3-f949145efdab` | Energetic American adult male | `en-US` | tts.md, cartesia.md |
| robyn | `cartesia/sonic-3` | `f31cc6a7-c1e8-4764-980c-60a361443dd1` | Neutral, mature Australian female | `en-AU` | tts.md, cartesia.md |
| ashley | `inworld/inworld-tts-2` | `Ashley` | Warm, natural American female | `en-US` | tts.md, inworld.md |
| edward | `inworld/inworld-tts-2` | `Edward` | Fast-talking, emphatic American male | `en-US` | tts.md, inworld.md |
| olivia | `inworld/inworld-tts-2` | `Olivia` | Upbeat, friendly British female | `en-GB` | tts.md, inworld.md |
| sumayya | `gradium/default` | `UtUE9ngy90ge8Gh7` | Warm, rounded Standard Arabic voice, bright and welcoming in a fuller, lower register | `ar` | tts.md, gradium.md |
| hamza | `gradium/default` | `gYbsUegByIyPiLpG` | Warm, rounded Standard Arabic voice with a steady, trustworthy manner | `ar` | tts.md, gradium.md |
| ara | `xai/tts-1` | `ara` | Warm, friendly | `en-US` | tts.md, spacexai.md |
| rex | `xai/tts-1` | `rex` | Confident, clear | `en-US` | tts.md, spacexai.md |
| astra | `rime/coda` | `astra` | Chipper, upbeat American female | `en-US` | tts.md, rime.md |
| hannah | `fishaudio/s2.1-pro` | `9a9cf47702da476aa4629e2506d4a857` | A conversational specialist. | `en-US` | tts.md, fishaudio.md |
| adrian | `fishaudio/s2.1-pro` | `bf322df2096a46f18c579d0baa36f41d` | Friendly, casual American male | `en-US` | tts.md, fishaudio.md |

The first six were already offered. The last seven are new. Every model above is current on
docs.livekit.io: none is marked deprecated or retired.

## Arabic

The receptionist speaks English and Arabic and tells the voice which one, reply by reply. Each
model is told a language only if docs.livekit.io lists it for that model, in the code it lists:

| Model | English | Arabic | Note |
| --- | --- | --- | --- |
| `cartesia/sonic-3` | `en` | `ar` | |
| `inworld/inworld-tts-2` | `en` | `ar` | Also lists `ars` (Najdi), `acw` (Hijazi) and `afb` (Gulf). Not used yet: see below. |
| `rime/coda` | `en` | `ar` | |
| `fishaudio/s2.1-pro` | `en` | `ar` | |
| `xai/tts-1` | `en` | `ar-SA` | Lists no plain `ar`, only `ar-EG`, `ar-SA` and `ar-AE`. Told Saudi Arabic. |
| `gradium/default` | `en` | not told | Lists `en`, `fr`, `de`, `es`, `pt` only. The Gradium page says LiveKit does not pass the language on to Gradium; the voice sets the spoken language. |

### Arabic-native voices

Sumayya and Hamza are the only Arabic voices with an id on docs.livekit.io. LiveKit describes
both as Standard Arabic, not Saudi or Gulf. They are recorded in Arabic, so English replies come
out in an Arabic voice. How that sounds has not been heard yet.

No Saudi or Gulf native voice has an id on docs.livekit.io. The Gradium page says its catalog
"includes ... Egyptian and Saudi Arabic" voices, but the ids are only in Gradium's own voice
library (docs.gradium.ai), so none is added here. To add one, the id has to come from a source
the project accepts.

Ara and Rex are American English voices on a model that lists Saudi Arabic (`ar-SA`), so their
Arabic replies are asked for as Saudi Arabic. That is the closest documented option, not a
native Saudi speaker.

Inworld lists Najdi (`ars`), Hijazi (`acw`) and Gulf (`afb`) Arabic codes. The Inworld voices are
still told plain `ar`, because switching them changes how three voices already in use sound and
has not been heard.

## Price

Not in this file. docs.livekit.io does not state per-voice prices. It links to
https://livekit.com/pricing/inference for current LiveKit Inference rates.

## Samples

The play buttons use `apps/dashboard/public/voices/<name>-<en|ar>.mp3`. The "Record voice samples"
workflow records them when `voices.py` changes on `week1-tenant-api`. The new voices have no
samples until that runs; the button shows "Sample not ready yet" meanwhile.
