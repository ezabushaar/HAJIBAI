FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends gcc g++ && rm -rf /var/lib/apt/lists/*
COPY pyproject.toml ./
COPY hajib_agent ./hajib_agent
RUN pip install --no-cache-dir .
CMD ["python", "-m", "hajib_agent.agent", "start"]
