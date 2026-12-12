"""Rate limit în memorie: token bucket per (limită, IP)."""
from __future__ import annotations

import threading
import time
from typing import Callable

from fastapi import HTTPException, Request

# cereri pe minut
LIMITS: dict[str, int] = {"help": 5, "chat": 20, "allocate": 60, "login": 10}


class RateLimiter:
    def __init__(self, limits: dict[str, int] | None = None, clock: Callable[[], float] = time.monotonic):
        self.limits = dict(LIMITS if limits is None else limits)
        self._clock = clock
        self._buckets: dict[tuple[str, str], tuple[float, float]] = {}
        self._lock = threading.Lock()

    def hit(self, name: str, key: str) -> float:
        """Consumă un token. Returnează 0 dacă e permis, altfel secundele până la următorul token."""
        capacity = self.limits.get(name)
        if not capacity:
            return 0.0
        rate = capacity / 60.0
        now = self._clock()
        with self._lock:
            tokens, last = self._buckets.get((name, key), (float(capacity), now))
            tokens = min(float(capacity), tokens + (now - last) * rate)
            if tokens >= 1.0:
                self._buckets[(name, key)] = (tokens - 1.0, now)
                return 0.0
            self._buckets[(name, key)] = (tokens, now)
            return (1.0 - tokens) / rate

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


def rate_limit(name: str):
    """Dependency FastAPI: `Depends(rate_limit("help"))`."""

    def dependency(request: Request) -> None:
        if not getattr(request.app.state.settings, "rate_limit_enabled", True):
            return
        ip = request.client.host if request.client else "unknown"
        wait = request.app.state.limiter.hit(name, ip)
        if wait > 0:
            raise HTTPException(
                status_code=429,
                detail="Prea multe cereri. Încearcă din nou peste puțin timp.",
                headers={"Retry-After": str(max(1, int(wait + 0.999)))},
            )

    return dependency
