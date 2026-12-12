"""Teste SSE: bus-ul face tail pe StateStore; evenimentele se emit direct cu store.append_event."""
from __future__ import annotations

import asyncio
import json

from app.factory import create_app
from app.security import issue_token
from app.store import MemoryStore
from tests.conftest import make_settings

TIMEOUT = 5.0


class Sse:
    """Client ASGI brut: rulează aplicația într-un task și colectează corpul; se oprește explicit."""

    def __init__(self, app, path="/api/stream", headers=None, query=""):
        self.app, self.chunks, self.start_msg = app, [], None
        self._disc = asyncio.Event()
        self.scope = {
            "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "GET", "path": path,
            "raw_path": path.encode(), "query_string": query.encode(), "root_path": "", "scheme": "http",
            "headers": [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()],
            "server": ("test", 80), "client": ("test", 1), "state": {},
        }

    async def _receive(self):
        if not hasattr(self, "_sent_req"):
            self._sent_req = True
            return {"type": "http.request", "body": b"", "more_body": False}
        await self._disc.wait()
        return {"type": "http.disconnect"}

    async def _send(self, msg):
        if msg["type"] == "http.response.start":
            self.start_msg = msg
        elif msg["type"] == "http.response.body" and msg.get("body"):
            self.chunks.append(msg["body"].decode())

    async def open(self):
        self.task = asyncio.create_task(self.app(self.scope, self._receive, self._send))
        await self.wait_for(lambda: self.start_msg is not None)
        return self

    @property
    def status(self):
        return self.start_msg["status"]

    @property
    def headers(self):
        return {k.decode(): v.decode() for k, v in self.start_msg["headers"]}

    @property
    def text(self):
        return "".join(self.chunks)

    def events(self):
        out = []
        for block in self.text.split("\n\n"):
            data = [ln[6:] for ln in block.split("\n") if ln.startswith("data: ")]
            if data:
                out.append(json.loads(data[0]))
        return out

    async def wait_for(self, cond, timeout=TIMEOUT):
        async def loop():
            while not cond():
                if self.task.done():
                    return
                await asyncio.sleep(0.01)
        await asyncio.wait_for(loop(), timeout)

    async def close(self):
        self._disc.set()
        try:
            await asyncio.wait_for(self.task, TIMEOUT)
        except (asyncio.TimeoutError, asyncio.CancelledError):
            self.task.cancel()


def make_app(store=None, **settings):
    store = store or MemoryStore()
    app = create_app(make_settings(**settings), store=store)
    app.state.bus.poll_interval = 0.02
    return app, store


def run(coro):
    return asyncio.run(asyncio.wait_for(coro, 20))


async def _finish(app, *streams):
    for s in streams:
        await s.close()
    await app.state.bus.stop()


def test_public_stream_headers_and_event_format():
    async def go():
        app, store = make_app()
        s = await Sse(app).open()
        assert s.status == 200
        assert s.headers["content-type"].startswith("text/event-stream")
        assert s.headers["cache-control"] == "no-cache"
        assert s.headers["x-accel-buffering"] == "no"
        eid = store.append_event("incident.published", "public", {"id": "inc_1", "severity": "critical"})
        await s.wait_for(lambda: len(s.events()) >= 1)
        ev = s.events()[0]
        assert ev == {"id": f"evt_{eid:06d}", "type": "incident.published", "audience": "public",
                      "at": ev["at"], "data": {"id": "inc_1", "severity": "critical"}}
        assert f"id: evt_{eid:06d}\nevent: incident.published\n" in s.text
        await _finish(app, s)
    run(go())


def test_private_events_never_reach_public_stream():
    async def go():
        app, store = make_app()
        pub = await Sse(app).open()
        adm = await Sse(app, "/api/admin/stream").open()
        store.append_event("help.created", "admin", {"id": "help_1", "zone": "z1"})
        store.append_event("staff.note", "staff", {"x": 1})
        store.append_event("zone.updated", "public", {"id": "z1"})
        await adm.wait_for(lambda: len(adm.events()) >= 3)
        await pub.wait_for(lambda: len(pub.events()) >= 1)
        await asyncio.sleep(0.2)
        assert [e["type"] for e in pub.events()] == ["zone.updated"]
        assert "help.created" not in pub.text and "help_1" not in pub.text and "staff.note" not in pub.text
        assert [e["type"] for e in adm.events()] == ["help.created", "staff.note", "zone.updated"]
        await _finish(app, pub, adm)
    run(go())


def test_replay_with_last_event_id_is_filtered_and_complete():
    async def go():
        app, store = make_app()
        a = store.append_event("zone.updated", "public", {"n": 1})
        store.append_event("help.created", "admin", {"secret": "x"})
        c = store.append_event("incident.published", "public", {"n": 2})
        s = await Sse(app, headers={"Last-Event-ID": f"evt_{a:06d}"}).open()
        await s.wait_for(lambda: len(s.events()) >= 1)
        await asyncio.sleep(0.1)
        assert [e["id"] for e in s.events()] == [f"evt_{c:06d}"]
        assert "secret" not in s.text
        adm = await Sse(app, "/api/admin/stream", headers={"Last-Event-ID": str(a)}).open()
        await adm.wait_for(lambda: len(adm.events()) >= 2)
        assert [e["type"] for e in adm.events()] == ["help.created", "incident.published"]
        await _finish(app, s, adm)
    run(go())


def test_new_subscriber_without_last_event_id_gets_no_history():
    async def go():
        app, store = make_app()
        store.append_event("zone.updated", "public", {})
        s = await Sse(app).open()
        await asyncio.sleep(0.15)
        assert s.events() == []
        await _finish(app, s)
    run(go())


def test_heartbeat():
    async def go():
        app, _ = make_app()
        app.state.bus.heartbeat_seconds = 0.1
        s = await Sse(app).open()
        await s.wait_for(lambda: ": heartbeat" in s.text)
        await _finish(app, s)
    run(go())


def test_forecast_throttle_last_wins():
    async def go():
        app, store = make_app()
        app.state.bus.forecast_throttle_seconds = 0.4
        s = await Sse(app).open()
        store.append_event("forecast.updated", "public", {"v": 1})
        await s.wait_for(lambda: len(s.events()) >= 1)
        for v in (2, 3, 4):
            store.append_event("forecast.updated", "public", {"v": v})
        other = store.append_event("zone.updated", "public", {})
        await s.wait_for(lambda: any(e["type"] == "zone.updated" for e in s.events()))
        assert [e["data"].get("v") for e in s.events() if e["type"] == "forecast.updated"] == [1]  # încă reținute
        await s.wait_for(lambda: len([e for e in s.events() if e["type"] == "forecast.updated"]) >= 2)
        fc = [e["data"]["v"] for e in s.events() if e["type"] == "forecast.updated"]
        assert fc == [1, 4]
        assert other  # zone.updated nu e throttled
        await _finish(app, s)
    run(go())


def test_disconnect_unsubscribes():
    async def go():
        app, _ = make_app()
        s = await Sse(app).open()
        assert len(app.state.bus._subs) == 1
        await s.close()
        assert len(app.state.bus._subs) == 0
        await app.state.bus.stop()
    run(go())


def test_admin_stream_requires_token_when_pin_set():
    async def go():
        app, store = make_app(admin_pin="1234")
        s = await Sse(app, "/api/admin/stream").open()
        assert s.status == 401
        await s.close()
        bad = await Sse(app, "/api/admin/stream", query="token=nope").open()
        assert bad.status == 401
        await bad.close()
        staff = issue_token(app.state.token_secret, "staff", 60)
        s2 = await Sse(app, "/api/admin/stream", query=f"token={staff}").open()
        assert s2.status == 403
        await s2.close()
        tok = issue_token(app.state.token_secret, "admin", 60)
        ok_q = await Sse(app, "/api/admin/stream", query=f"token={tok}").open()
        ok_h = await Sse(app, "/api/admin/stream", headers={"Authorization": f"Bearer {tok}"}).open()
        assert ok_q.status == 200 and ok_h.status == 200
        store.append_event("help.created", "admin", {"id": "h"})
        await ok_q.wait_for(lambda: len(ok_q.events()) >= 1)
        # streamul public rămâne deschis chiar și cu PIN
        pub = await Sse(app).open()
        assert pub.status == 200
        await _finish(app, ok_q, ok_h, pub)
    run(go())


def test_admin_stream_open_in_demo_mode():
    async def go():
        app, _ = make_app()
        s = await Sse(app, "/api/admin/stream").open()
        assert s.status == 200
        await _finish(app, s)
    run(go())


def test_lifespan_starts_and_stops_bus(store):
    from fastapi.testclient import TestClient
    app = create_app(make_settings(), store=store)
    with TestClient(app) as c:
        assert app.state.bus._task is not None and not app.state.bus._task.done()
        assert c.get("/api/health").status_code == 200
    assert app.state.bus._task is None
