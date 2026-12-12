const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 8000;
const DATA_DIR = path.join(__dirname, "data");

function readJson(fileName, fallbackKey) {
  try {
    const raw = fs.readFileSync(path.join(DATA_DIR, fileName), "utf8");
    const parsed = JSON.parse(raw);
    return parsed[fallbackKey] || parsed;
  } catch {
    return [];
  }
}

let state = {
  zones: readJson("zones.json", "zones"),
  lineup: readJson("lineup.json", "artists"),
  incidents: readJson("incidents.json", "incidents")
};

function computeZoneMetrics(zone, newCap) {
  if (zone.status === "closed") {
    return { capacity_percent: newCap, wait_time_minutes: 0, status: "closed" };
  }
  const clamped = Math.max(0, Math.min(100, Number(newCap) || 0));
  let wait = 0;
  if (zone.type === "bar" || zone.type === "food") {
    wait = Math.round((clamped / 100) * 25 + (clamped > 80 ? 8 : 0));
  } else if (zone.type === "stage") {
    wait = clamped > 75 ? Math.round((clamped - 70) * 0.6) : Math.round(clamped * 0.05);
  } else {
    wait = clamped > 60 ? 5 : 0;
  }
  const status = clamped >= 80 ? "crowded" : "open";
  return { capacity_percent: clamped, wait_time_minutes: wait, status };
}

function resetState() {
  state = {
    zones: readJson("zones.json", "zones"),
    lineup: readJson("lineup.json", "artists"),
    incidents: readJson("incidents.json", "incidents")
  };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(payload, null, 2));
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    return res.end();
  }

  const url = req.url.split("?")[0];

  if (req.method === "GET" && url === "/api/state") {
    return sendJson(res, 200, state);
  }
  if (req.method === "GET" && url === "/api/zones") {
    return sendJson(res, 200, state.zones);
  }
  if (req.method === "GET" && url === "/api/lineup") {
    return sendJson(res, 200, state.lineup);
  }
  if (req.method === "GET" && url === "/api/incidents") {
    return sendJson(res, 200, state.incidents);
  }

  let body = "";
  req.on("data", chunk => (body += chunk));
  req.on("end", () => {
    let data = {};
    if (body) {
      try {
        data = JSON.parse(body);
      } catch {
        return sendJson(res, 400, { error: "Invalid JSON body" });
      }
    }

    if (req.method === "POST" && url.startsWith("/api/admin/zones/")) {
      const zoneId = url.replace("/api/admin/zones/", "");
      state.zones = state.zones.map(z => {
        if (z.id !== zoneId) return z;
        const nextStatus = data.status || z.status;
        const cap = data.capacity_percent !== undefined ? Number(data.capacity_percent) : z.capacity_percent;
        if (nextStatus === "closed") {
          return { ...z, status: "closed", capacity_percent: cap, wait_time_minutes: 0 };
        }
        const metrics = computeZoneMetrics({ ...z, status: nextStatus }, cap);
        return { ...z, ...metrics };
      });
      return sendJson(res, 200, { ok: true, zones: state.zones });
    }

    if (req.method === "POST" && url === "/api/admin/scenarios/saturate-main") {
      state.zones = state.zones.map(z => {
        if (z.id === "main_stage") return { ...z, ...computeZoneMetrics({ ...z, status: "open" }, 95) };
        if (z.id === "bar_central") return { ...z, ...computeZoneMetrics({ ...z, status: "open" }, 91) };
        return z;
      });
      const inc = data.incident || {
        id: `inc_${Date.now()}`,
        type: "crowd_advisory",
        severity: "critical",
        title: "Capacitate Critică (95%) la Main Stage",
        description: "Flux masiv înainte de headliner. Redirecționare spre Techno Tent și Chill Garden.",
        affected_zone_id: "main_stage",
        timestamp: new Date().toISOString()
      };
      state.incidents.unshift(inc);
      return sendJson(res, 200, { ok: true, state });
    }

    if (req.method === "POST" && url === "/api/admin/scenarios/weather-alert") {
      state.zones = state.zones.map(z => {
        if (z.id === "main_stage") return { ...z, status: "closed", capacity_percent: 12, wait_time_minutes: 0 };
        if (z.id === "techno_tent") return { ...z, ...computeZoneMetrics({ ...z, status: "open" }, 94) };
        return z;
      });
      const inc = data.incident || {
        id: `inc_${Date.now()}`,
        type: "weather_alert",
        severity: "critical",
        title: "ALERTĂ METEO: Rafale de ploaie pe Main Stage",
        description: "Main Stage suspendată temporar. Adăpostiți-vă în Techno Tent (acoperit).",
        affected_zone_id: "main_stage",
        timestamp: new Date().toISOString()
      };
      state.incidents.unshift(inc);
      return sendJson(res, 200, { ok: true, state });
    }

    if (req.method === "POST" && url === "/api/admin/scenarios/headliner-delay") {
      state.lineup = state.lineup.map(art => {
        if (!art.is_headliner || art.stage_id !== "main_stage") return art;
        return { ...art, status: "delayed_30m", delay_minutes: 30, start_time: "22:30", end_time: "00:30" };
      });
      const inc = data.incident || {
        id: `inc_${Date.now()}`,
        type: "schedule_change",
        severity: "warning",
        title: "HEADLINER DELAY: SOLARIS întârzie 30 min",
        description: "Show-ul SOLARIS pe Main Stage începe la 22:30.",
        affected_zone_id: "main_stage",
        timestamp: new Date().toISOString()
      };
      state.incidents.unshift(inc);
      return sendJson(res, 200, { ok: true, state });
    }

    if (req.method === "POST" && url === "/api/admin/incidents") {
      const inc = {
        id: data.id || `inc_${Date.now()}`,
        type: data.type || "lost_and_found",
        severity: data.severity || "info",
        title: data.title || "Incident nou",
        description: data.description || "",
        affected_zone_id: data.affected_zone_id || "bar_central",
        timestamp: data.timestamp || new Date().toISOString()
      };
      state.incidents.unshift(inc);
      return sendJson(res, 201, { ok: true, incident: inc });
    }

    if (req.method === "POST" && url === "/api/admin/simulator/tick") {
      if (Array.isArray(data.zones)) {
        state.zones = data.zones;
      }
      return sendJson(res, 200, { ok: true, zones: state.zones });
    }

    if (req.method === "POST" && url === "/api/admin/reset") {
      resetState();
      return sendJson(res, 200, { ok: true, state });
    }

    sendJson(res, 404, { error: "Endpoint not found" });
  });
});

server.listen(PORT, () => {
  console.log(`PulseStage Backend running on http://localhost:${PORT}`);
});
