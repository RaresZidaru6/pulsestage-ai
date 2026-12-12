"""Bus SSE în proces: face tail pe `StateStore.list_events` și distribuie în cozi asyncio per abonat.

Sursa de adevăr a evenimentelor este store-ul (`append_event`). Bus-ul nu emite nimic singur.
Audiențe: `public` primește DOAR evenimente cu audience == "public"; `admin` primește toate.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from collections.abc import AsyncIterator
from typing import Literal

from app.store import StateStore

log = logging.getLogger("pulsestage.stream")

Audience = Literal["public", "admin"]
THROTTLED_TYPE = "forecast.updated"
QUEUE_MAX = 256


def format_event(ev: dict) -> dict:
    """Forma StreamEvent din contractele de date (id string strict crescător)."""
    return {"id": f"evt_{int(ev['id']):06d}", "type": ev["type"], "audience": ev["audience"], "at": ev["at"], "data": ev["data"]}


def sse_message(ev: dict) -> str:
    out = format_event(ev)
    return f"id: {out['id']}\nevent: {out['type']}\ndata: {json.dumps(out, ensure_ascii=False)}\n\n"


def parse_last_event_id(value: str | None) -> int:
    m = re.search(r"(\d+)\s*$", value or "")
    return int(m.group(1)) if m else 0


def allowed(audience: Audience, ev: dict) -> bool:
    """Filtrarea de confidențialitate: publicul vede strict `public`."""
    return audience == "admin" or ev.get("audience") == "public"


class _Subscriber:
    def __init__(self, audience: Audience) -> None:
        self.audience = audience
        self.queue: asyncio.Queue[dict] = asyncio.Queue(maxsize=QUEUE_MAX)
        self.overflow = False


class StreamBus:
    def __init__(self, store: StateStore, poll_interval: float = 0.2, heartbeat_seconds: float = 15.0,
                 forecast_throttle_seconds: float = 2.0) -> None:
        self.store = store
        self.poll_interval = min(poll_interval, 0.25)
        self.heartbeat_seconds = heartbeat_seconds
        self.forecast_throttle_seconds = forecast_throttle_seconds
        self._subs: set[_Subscriber] = set()
        self._task: asyncio.Task | None = None
        self._loop: asyncio.AbstractEventLoop | None = None
        self._last_id = 0

    # --- ciclu de viață ---
    def _latest_id(self) -> int:
        events = self.store.list_events(0, None)
        return int(events[-1]["id"]) if events else 0

    async def start(self) -> None:
        loop = asyncio.get_running_loop()
        if self._task and not self._task.done() and self._loop is loop:
            return
        self._loop = loop
        self._last_id = await asyncio.to_thread(self._latest_id)
        self._task = loop.create_task(self._tail(), name="stream-bus-tail")

    async def stop(self) -> None:
        task, self._task = self._task, None
        if task and not task.done():
            task.cancel()
            try:
                await task
            except (asyncio.CancelledError, RuntimeError):
                pass
        self._subs.clear()

    async def _tail(self) -> None:
        while True:
            try:
                events = await asyncio.to_thread(self.store.list_events, self._last_id, None)
                for ev in events:
                    self._last_id = max(self._last_id, int(ev["id"]))
                    self._dispatch(ev)
            except asyncio.CancelledError:
                raise
            except Exception:  # bus-ul nu trebuie să cadă niciodată
                log.exception("stream bus tail error")
            await asyncio.sleep(self.poll_interval)

    def _dispatch(self, ev: dict) -> None:
        for sub in list(self._subs):
            if not allowed(sub.audience, ev):
                continue
            try:
                sub.queue.put_nowait(ev)
            except asyncio.QueueFull:
                sub.overflow = True  # clientul se reconectează cu Last-Event-ID

    # --- abonare ---
    async def subscribe(self, audience: Audience, last_event_id: int = 0) -> AsyncIterator[str]:
        """Generator de mesaje SSE (text). Se oprește la anulare (deconectare client)."""
        await self.start()
        sub = _Subscriber(audience)
        self._subs.add(sub)
        try:
            yield "retry: 3000\n\n: connected\n\n"
            sent_up_to = last_event_id
            last_forecast_at = float("-inf")
            pending: dict | None = None
            if last_event_id > 0:
                replay = await asyncio.to_thread(
                    self.store.list_events, last_event_id, "public" if audience == "public" else None)
                replay = [e for e in replay if allowed(audience, e)]
                last_fc = max((e["id"] for e in replay if e["type"] == THROTTLED_TYPE), default=None)
                for e in replay:
                    sent_up_to = max(sent_up_to, int(e["id"]))
                    if e["type"] == THROTTLED_TYPE and e["id"] != last_fc:
                        continue  # la replay doar ultima prognoză contează
                    if e["type"] == THROTTLED_TYPE:
                        last_forecast_at = time.monotonic()
                    yield sse_message(e)
            else:
                sent_up_to = self._last_id
            next_hb = time.monotonic() + self.heartbeat_seconds
            while not sub.overflow:
                now = time.monotonic()
                due = next_hb
                if pending is not None:
                    due = min(due, last_forecast_at + self.forecast_throttle_seconds)
                try:
                    ev = await asyncio.wait_for(sub.queue.get(), timeout=max(0.0, due - now))
                except asyncio.TimeoutError:
                    ev = None
                now = time.monotonic()
                if ev is not None and int(ev["id"]) > sent_up_to and allowed(audience, ev):
                    sent_up_to = int(ev["id"])
                    if ev["type"] == THROTTLED_TYPE:
                        pending = ev  # ultimul câștigă
                    else:
                        yield sse_message(ev)
                        next_hb = now + self.heartbeat_seconds
                if pending is not None and now - last_forecast_at >= self.forecast_throttle_seconds:
                    last_forecast_at = now
                    yield sse_message(pending)
                    pending = None
                    next_hb = now + self.heartbeat_seconds
                if ev is None and now >= next_hb:
                    yield ": heartbeat\n\n"
                    next_hb = now + self.heartbeat_seconds
        finally:
            self._subs.discard(sub)
