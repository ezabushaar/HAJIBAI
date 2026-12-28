"""Truthful status for the dashboard (design v6).

Two facts only the agent can know:
- it is running (a heartbeat every 60 seconds), and
- a real carrier call reached a business, using published config version N.
The dashboard shows "Live" only from these, never from settings.
"""

from __future__ import annotations

import logging
import os
import socket
import threading
import time
from datetime import datetime, timezone
from typing import Any

logger = logging.getLogger("hajib.status")
HEARTBEAT_SECONDS = 60


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def record_routed_call(repo: Any, organization_id: str, dialed_e164: str | None, config_version: int) -> bool:
    """Called for a real carrier call only (never a test or demo). Never raises: status must not break a call."""
    write = getattr(repo, "record_status", None)
    if write is None or not dialed_e164:
        return False
    try:
        write(organization_id, dialed_e164, int(config_version), now_iso())
        return True
    except Exception:
        logger.exception("could not record receptionist status")
        return False


def worker_id() -> str:
    return os.environ.get("HAJIB_WORKER_ID") or f"{socket.gethostname()}-{os.getpid()}"


def start_heartbeat(repo: Any, version: str = "", interval: float = HEARTBEAT_SECONDS) -> threading.Thread | None:
    beat = getattr(repo, "heartbeat", None)
    if beat is None:
        return None
    wid = worker_id()

    def run() -> None:
        while True:
            try:
                beat(wid, version, now_iso())
            except Exception:
                logger.exception("heartbeat failed")
            time.sleep(interval)

    t = threading.Thread(target=run, name="hajib-heartbeat", daemon=True)
    t.start()
    return t
