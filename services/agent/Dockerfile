# Built by LiveKit Cloud when the agent is deployed. Follows LiveKit's rules for custom images:
# glibc base, fixed start command, non-root user, no secrets and no LIVEKIT_* values baked in.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1

RUN apt-get update \
  && apt-get install -y --no-install-recommends gcc g++ \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --create-home --uid 10001 appuser

WORKDIR /app
COPY pyproject.toml ./
COPY hajib_agent ./hajib_agent
RUN pip install --no-cache-dir .

# Not secrets. The project address, and TEST model defaults so a first call can be made.
# The models are NOT approved: Arabic quality has not been tested. Override any of them with an
# agent secret of the same name once the bake-off picks the real ones.
ENV SUPABASE_URL=https://anrzankfpmzxuclleakb.supabase.co \
    HAJIB_STT_MODEL=assemblyai/universal-3-6-pro \
    HAJIB_LLM_MODEL=openai/gpt-4.1-mini \
    HAJIB_TTS_MODEL=cartesia/sonic-3:9626c31c-bec5-4cca-baa8-f8ba9e84c8bc

USER appuser
CMD ["python", "-m", "hajib_agent.agent", "start"]
