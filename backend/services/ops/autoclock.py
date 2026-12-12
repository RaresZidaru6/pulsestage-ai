"""Avansare automată opțională a ceasului (fir de fundal, pornit/oprit din panou)."""
from __future__ import annotations

import logging
import threading
from typing import Callable

from app.store import StateStore

from .engine import advance

log = logging.getLogger("pulsestage")


class AutoClock:
    def __init__(self, store: StateStore, compose: Callable | None = None):
        self.store, self.compose = store, compose
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.interval, self.step = 10.0, 5

    @property
    def running(self) -> bool:
        return self._thread is not None and self._thread.is_alive() and not self._stop.is_set()

    def start(self, interval_seconds: float, step_min: int) -> None:
        self.stop()
        self.interval, self.step = interval_seconds, step_min
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._run, args=(self._stop,), name="auto-clock", daemon=True)
        self._thread.start()

    def _run(self, stop: threading.Event) -> None:
        while not stop.wait(self.interval):
            try:
                advance(self.store, self.step, True, self.compose)
            except Exception:  # nu oprim bucla din cauza unui tick eșuat
                log.exception("tick automat eșuat")

    def stop(self) -> None:
        self._stop.set()
        if self._thread and self._thread is not threading.current_thread():
            self._thread.join(timeout=2)
        self._thread = None
