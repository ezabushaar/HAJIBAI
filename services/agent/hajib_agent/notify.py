"""Wake the staff notification sender right after a caller message is saved.

The message and its notifications are already stored in the database by then (a trigger queues
them in the same transaction), so this only tells the website "there is work, go now". It sends
no message content. It runs in the background and never fails or slows the call: if it does not
get through, the sender's schedule picks the notifications up a few minutes later.
"""
from __future__ import annotations

import logging
import os
import threading
import urllib.request
from typing import Callable

logger = logging.getLogger("hajib.notify")

Post = Callable[[str, dict[str, str]], None]


def _urllib_post(url: str, headers: dict[str, str]) -> None:
    req = urllib.request.Request(url, data=b"", headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=10) as resp:
        resp.read()


def _in_background(fn: Callable[[], None]) -> None:
    threading.Thread(target=fn, name="notify-kick", daemon=True).start()


def make_sender_kick(
    url: str,
    secret: str,
    post: Post | None = None,
    start: Callable[[Callable[[], None]], None] | None = None,
) -> Callable[[], None]:
    """A function that wakes the sender. The secret is sent only to this https address."""
    if not url.startswith("https://"):
        raise ValueError("The notification sender address must be https")
    send = post or _urllib_post
    run = start or _in_background

    def attempt() -> None:
        try:
            send(url, {"Authorization": f"Bearer {secret}"})
        except Exception as exc:  # never let a notification problem reach the call
            logger.warning("could not wake the notification sender: %s", type(exc).__name__)

    return lambda: run(attempt)


def sender_kick_from_env() -> Callable[[], None] | None:
    """Built from NOTIFY_SENDER_URL and NOTIFY_SENDER_SECRET. None when either is missing."""
    url = os.environ.get("NOTIFY_SENDER_URL", "").strip()
    secret = os.environ.get("NOTIFY_SENDER_SECRET", "").strip()
    if not url or not secret:
        return None
    return make_sender_kick(url, secret)
