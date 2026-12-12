from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path
from typing import Any, Literal

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types
from pydantic import BaseModel

load_dotenv()
log = logging.getLogger("pulsestage")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

DEFAULT_ZONES: list[dict[str, Any]] = [
    {
        "id": "main_stage",
        "name": "Main Stage",
        "type": "stage",
        "capacity_percent": 68,
        "max_capacity_people": 15000,
        "wait_time_minutes": 4,
        "coordinates": {"x": 500, "y": 150},
        "status": "open",
        "is_outdoor": True,
        "amenities": ["VIP Deck", "Main Audio Tower", "Hydration Point East"],
    },
    {
        "id": "techno_tent",
        "name": "Techno Tent",
        "type": "stage",
        "capacity_percent": 82,
        "max_capacity_people": 4500,
        "wait_time_minutes": 12,
        "coordinates": {"x": 820, "y": 360},
        "status": "crowded",
        "is_outdoor": False,
        "amenities": ["Covered Dome", "360 Sound", "Side Bar"],
    },
    {
        "id": "chill_garden",
        "name": "Chill Garden",
        "type": "stage",
        "capacity_percent": 35,
        "max_capacity_people": 2000,
        "wait_time_minutes": 0,
        "coordinates": {"x": 180, "y": 420},
        "status": "open",
        "is_outdoor": True,
        "amenities": ["Hammocks", "Beanbags", "Phone Charging Station", "Matcha & Tea Bar"],
    },
    {
        "id": "food_court_nord",
        "name": "Food Court Nord",
        "type": "food",
        "capacity_percent": 74,
        "max_capacity_people": 2500,
        "wait_time_minutes": 18,
        "coordinates": {"x": 320, "y": 240},
        "status": "open",
        "is_outdoor": True,
        "amenities": ["Vegan Options", "Smash Burgers", "Wood-fired Pizza", "Free Water Refill"],
    },
    {
        "id": "bar_central",
        "name": "Bar Central",
        "type": "bar",
        "capacity_percent": 86,
        "max_capacity_people": 1200,
        "wait_time_minutes": 16,
        "coordinates": {"x": 510, "y": 460},
        "status": "crowded",
        "is_outdoor": True,
        "amenities": ["Fast-Track Wristband Top-up", "Draft Beer", "Signature Cocktails"],
    },
    {
        "id": "medical_point",
        "name": "Medical Point",
        "type": "service",
        "capacity_percent": 15,
        "max_capacity_people": 100,
        "wait_time_minutes": 0,
        "coordinates": {"x": 650, "y": 650},
        "status": "open",
        "is_outdoor": False,
        "amenities": ["24/7 Paramedics", "Earplugs Free", "Electrolytes", "Safe Space Tent"],
    },
]

DEFAULT_ARTISTS: list[dict[str, Any]] = [
    {
        "id": "art_01",
        "name": "Aether & The Pulse",
        "stage_id": "main_stage",
        "stage_name": "Main Stage",
        "genre": "Melodic Techno / Live Electronic",
        "start_time": "18:00",
        "end_time": "19:30",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["euphoric", "sunset-vibes", "live-synths", "energetic"],
        "crowd_draw_index": 0.72,
        "short_bio": "Duo berlinez cunoscut pentru show-uri audio-vizuale cu sintetizatoare modulare.",
    },
    {
        "id": "art_02",
        "name": "KINETIX",
        "stage_id": "main_stage",
        "stage_name": "Main Stage",
        "genre": "Drum & Bass / Neurofunk",
        "start_time": "20:00",
        "end_time": "21:30",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["high-energy", "heavy-bass", "moshpit", "fast-paced"],
        "crowd_draw_index": 0.85,
        "short_bio": "Producător UK cu drop-uri explozive și vizualuri laser sincronizate.",
    },
    {
        "id": "art_03",
        "name": "SOLARIS (Headliner)",
        "stage_id": "main_stage",
        "stage_name": "Main Stage",
        "genre": "Progressive House / Stadium Anthem",
        "start_time": "22:00",
        "end_time": "00:00",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": True,
        "vibe_tags": ["headliner", "pyrotechnics", "anthemic", "peak-time"],
        "crowd_draw_index": 0.98,
        "short_bio": "Capul de afiș al serii, cu o producție pirotehnică 360°.",
    },
    {
        "id": "art_04",
        "name": "Valkyrie Live",
        "stage_id": "main_stage",
        "stage_name": "Main Stage",
        "genre": "Electro-Pop / Indie Dance",
        "start_time": "00:30",
        "end_time": "02:00",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["danceable", "vocal-heavy", "after-hours", "neon"],
        "crowd_draw_index": 0.68,
        "short_bio": "Voce live peste beat-uri retro-futuriste.",
    },
    {
        "id": "art_05",
        "name": "Subzero Protocol",
        "stage_id": "techno_tent",
        "stage_name": "Techno Tent",
        "genre": "Industrial Techno",
        "start_time": "18:30",
        "end_time": "20:30",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["dark", "underground", "hypnotic", "strobe-heavy"],
        "crowd_draw_index": 0.65,
        "short_bio": "BPM ridicat și percuții metalice într-o atmosferă warehouse.",
    },
    {
        "id": "art_06",
        "name": "Mira K",
        "stage_id": "techno_tent",
        "stage_name": "Techno Tent",
        "genre": "Acid Techno / Hardgroove",
        "start_time": "20:30",
        "end_time": "22:30",
        "status": "delayed_15m",
        "delay_minutes": 15,
        "is_headliner": False,
        "vibe_tags": ["acid-303", "groovy", "sweaty", "relentless"],
        "crowd_draw_index": 0.82,
        "short_bio": "Reginele liniilor TB-303 din scena underground est-europeană.",
    },
    {
        "id": "art_07",
        "name": "OBSCURA",
        "stage_id": "techno_tent",
        "stage_name": "Techno Tent",
        "genre": "Peak-Time Dark Techno",
        "start_time": "22:30",
        "end_time": "01:00",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": True,
        "vibe_tags": ["intense", "warehouse", "industrial", "minimal-lights"],
        "crowd_draw_index": 0.91,
        "short_bio": "Set de 2.5 ore fără compromisuri, axat pe sub-bass profund.",
    },
    {
        "id": "art_08",
        "name": "Sector 9",
        "stage_id": "techno_tent",
        "stage_name": "Techno Tent",
        "genre": "Schranz / Hard Techno",
        "start_time": "01:00",
        "end_time": "03:00",
        "status": "cancelled",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["hard-techno", "closing-set"],
        "crowd_draw_index": 0.0,
        "short_bio": "Anulat din motive tehnice/de transport. Slotul va fi preluat de un B2B surpriză.",
    },
    {
        "id": "art_09",
        "name": "Nalu & The Waves",
        "stage_id": "chill_garden",
        "stage_name": "Chill Garden",
        "genre": "Downtempo / Organic House",
        "start_time": "17:00",
        "end_time": "19:00",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["relaxing", "hammocks", "acoustic-elements", "warm"],
        "crowd_draw_index": 0.45,
        "short_bio": "Mix organic cu instrumente de percuție live și field recordings.",
    },
    {
        "id": "art_10",
        "name": "Velvet Echo",
        "stage_id": "chill_garden",
        "stage_name": "Chill Garden",
        "genre": "Lo-Fi Beats / Nu-Jazz",
        "start_time": "19:00",
        "end_time": "21:00",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["chill", "jazz-fusion", "cocktail-vibe", "laid-back"],
        "crowd_draw_index": 0.50,
        "short_bio": "Saxofon live peste beat-uri lo-fi ideale pentru pauza de la scenele mari.",
    },
    {
        "id": "art_11",
        "name": "Breeze Collective",
        "stage_id": "chill_garden",
        "stage_name": "Chill Garden",
        "genre": "Ambient / Psybient",
        "start_time": "21:00",
        "end_time": "23:30",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["dreamy", "immersive", "reset-zone", "spatial-audio"],
        "crowd_draw_index": 0.38,
        "short_bio": "Soundscape-uri spațiale gândite pentru decompresie senzorială.",
    },
    {
        "id": "art_12",
        "name": "Midnight Nomad",
        "stage_id": "chill_garden",
        "stage_name": "Chill Garden",
        "genre": "Deep Dub / Balearic",
        "start_time": "23:30",
        "end_time": "02:00",
        "status": "on_time",
        "delay_minutes": 0,
        "is_headliner": False,
        "vibe_tags": ["hypnotic-chill", "deep-bass", "stargazing"],
        "crowd_draw_index": 0.42,
        "short_bio": "Selecție balearică și dub pentru finalul nopții sub cerul liber.",
    },
]

DEFAULT_INCIDENTS: list[dict[str, Any]] = [
    {
        "id": "inc_101",
        "type": "schedule_change",
        "severity": "warning",
        "title": "Întârziere 15 min: Mira K @ Techno Tent",
        "description": "Setul artistei Mira K începe la 20:45 din cauza unei întârzieri la transferul de la aeroport.",
        "affected_zone_id": "techno_tent",
        "timestamp": "2026-08-15T19:50:00Z",
        "resolved": False,
    },
    {
        "id": "inc_102",
        "type": "schedule_change",
        "severity": "info",
        "title": "Slot anulat: Sector 9 (01:00 - Techno Tent)",
        "description": "Sector 9 nu mai poate ajunge. Un invitat surpriză B2B va fi anunțat la 23:30.",
        "affected_zone_id": "techno_tent",
        "timestamp": "2026-08-15T18:10:00Z",
        "resolved": False,
    },
    {
        "id": "inc_103",
        "type": "lost_and_found",
        "severity": "info",
        "title": "Obiect găsit: Rucsac negru Nike + chei auto",
        "description": "Predat la Info Point lângă Bar Central. Poate fi revendicat pe baza actului de identitate.",
        "affected_zone_id": "bar_central",
        "timestamp": "2026-08-15T19:32:00Z",
        "resolved": False,
    },
    {
        "id": "inc_104",
        "type": "crowd_advisory",
        "severity": "warning",
        "title": "Aglomerație ridicată la Bar Central",
        "description": "Timpul de așteptare a depășit 15 minute. Recomandăm barurile secundare din Chill Garden.",
        "affected_zone_id": "bar_central",
        "timestamp": "2026-08-15T20:10:00Z",
        "resolved": False,
    },
]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _load_list_from_json(filename: str, key: str, fallback: list[dict[str, Any]]) -> list[dict[str, Any]]:
    path = DATA_DIR / filename
    if path.exists():
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(raw, dict) and isinstance(raw.get(key), list):
                return json.loads(json.dumps(raw[key]))
            if isinstance(raw, list):
                return json.loads(json.dumps(raw))
        except Exception:
            pass
    return json.loads(json.dumps(fallback))


def _compute_zone_metrics(zone: dict[str, Any], new_cap: int) -> dict[str, Any]:
    if zone.get("status") == "closed":
        return {"capacity_percent": new_cap, "wait_time_minutes": 0, "status": "closed"}
    clamped = max(0, min(100, int(new_cap)))
    ztype = zone.get("type", "stage")
    if ztype in ("bar", "food"):
        wait = round((clamped / 100) * 25 + (8 if clamped > 80 else 0))
    elif ztype == "stage":
        wait = round((clamped - 70) * 0.6) if clamped > 75 else round(clamped * 0.05)
    else:
        wait = 5 if clamped > 60 else 0
    status = "crowded" if clamped >= 80 else "open"
    return {"capacity_percent": clamped, "wait_time_minutes": wait, "status": status}


def _build_initial_state() -> dict[str, Any]:
    return {
        "zones": _load_list_from_json("zones.json", "zones", DEFAULT_ZONES),
        "lineup": _load_list_from_json("lineup.json", "artists", DEFAULT_ARTISTS),
        "incidents": _load_list_from_json("incidents.json", "incidents", DEFAULT_INCIDENTS),
    }


STATE: dict[str, Any] = _build_initial_state()

app = FastAPI(title="PulseStage AI Backend")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.mount("/vendor", StaticFiles(directory=BASE_DIR / "vendor"), name="vendor")


class ChatRequest(BaseModel):
    message: str
    user_location: str = "main_stage"


class ZoneUpdatePayload(BaseModel):
    capacity_percent: int | None = None
    wait_time_minutes: int | None = None
    status: str | None = None


class IncidentCreatePayload(BaseModel):
    id: str | None = None
    type: str = "lost_and_found"
    severity: str = "info"
    title: str
    description: str = ""
    affected_zone_id: str = "bar_central"
    timestamp: str | None = None


class SimulatorTickPayload(BaseModel):
    zones: list[dict[str, Any]] | None = None


class CardItem(BaseModel):
    title: str
    subtitle: str
    badge: str


class ChatResponse(BaseModel):
    reply: str
    highlight_zone: str | None = None
    cards: list[CardItem] = []
    alert_level: Literal["normal", "warning", "critical"] = "normal"


def get_live_zones() -> dict[str, Any]:
    """Returneaza starea curenta a zonelor (id, name, type, capacity_percent, wait_time_minutes, status, coordinates, amenities)."""
    return {"zones": STATE["zones"]}


def search_lineup(query: str = "") -> dict[str, Any]:
    """Cauta artisti dupa nume, scena (stage_name), gen, vibe_tags sau status (on_time, delayed_15m, delayed_30m, cancelled)."""
    q = query.strip().lower()
    if not q:
        return {"artists": STATE["lineup"]}
    matches = [
        artist
        for artist in STATE["lineup"]
        if q in str(artist).lower()
    ]
    return {"artists": matches if matches else STATE["lineup"]}


def get_active_incidents() -> dict[str, Any]:
    """Returneaza incidentele, alertele meteo, modificarile de program si obiectele pierdute/gasite active."""
    active = [inc for inc in STATE["incidents"] if not inc.get("resolved", False)]
    return {"incidents": active}


def report_lost_or_emergency(
    incident_type: str,
    title: str,
    description: str,
    affected_zone_id: str = "bar_central",
    severity: str = "warning",
) -> dict[str, Any]:
    """Inregistreaza un incident nou (lost_and_found, weather_alert, schedule_change, crowd_advisory sau urgenta)."""
    entry = {
        "id": f"inc_{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "type": incident_type,
        "severity": severity,
        "title": title,
        "description": description,
        "affected_zone_id": affected_zone_id,
        "timestamp": _now_iso(),
        "resolved": False,
    }
    STATE["incidents"].insert(0, entry)
    return {"recorded": True, "incident": entry, "total_incidents": len(STATE["incidents"])}


TOOLS = [get_live_zones, search_lineup, get_active_incidents, report_lost_or_emergency]

SYSTEM_INSTRUCTION = """
Esti PulseStage AI, asistentul live al festivalului PulseStage Fest 2026.
Raspunde clar, concis si util in limba romana.
Foloseste intotdeauna tool-urile disponibile (get_live_zones, search_lineup, get_active_incidents, report_lost_or_emergency)
inainte sa raspunzi despre aglomeratie, timpi de asteptare, artisti, program, intarzieri, anulari, obiecte pierdute sau urgente.
Cand recomanzi o zona sau mentionezi o scena/locatie, pune in `highlight_zone` id-ul zonei din `zones` (ex. `chill_garden`, `techno_tent`, `main_stage`, `food_court_nord`, `bar_central`, `medical_point`), daca exista o zona relevanta.
Seteaza `alert_level` pe:
- "critical" pentru urgente, alerte meteo severe sau zone inchise/critice;
- "warning" pentru intarzieri de program, anulari sau aglomeratie mare;
- "normal" in rest.
"""


def _get_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("Lipseste GEMINI_API_KEY din fisierul .env")
    return genai.Client(api_key=api_key)


@app.get("/api/state")
def get_state() -> dict[str, Any]:
    return STATE


@app.get("/api/zones")
def get_zones() -> list[dict[str, Any]]:
    return STATE["zones"]


@app.get("/api/lineup")
def get_lineup() -> list[dict[str, Any]]:
    return STATE["lineup"]


@app.get("/api/incidents")
def get_incidents() -> list[dict[str, Any]]:
    return STATE["incidents"]


@app.post("/api/admin/zones/{zone_id}")
def admin_update_zone(zone_id: str, payload: ZoneUpdatePayload) -> dict[str, Any]:
    for idx, z in enumerate(STATE["zones"]):
        if z.get("id") == zone_id:
            next_status = payload.status if payload.status is not None else z.get("status", "open")
            cap = payload.capacity_percent if payload.capacity_percent is not None else z.get("capacity_percent", 0)
            if next_status == "closed":
                STATE["zones"][idx] = {**z, "status": "closed", "capacity_percent": cap, "wait_time_minutes": 0}
            else:
                metrics = _compute_zone_metrics({**z, "status": next_status}, cap)
                if payload.wait_time_minutes is not None:
                    metrics["wait_time_minutes"] = payload.wait_time_minutes
                STATE["zones"][idx] = {**z, **metrics}
            break
    return {"ok": True, "zones": STATE["zones"]}


@app.post("/api/admin/scenarios/saturate-main")
def scenario_saturate_main() -> dict[str, Any]:
    for idx, z in enumerate(STATE["zones"]):
        if z.get("id") == "main_stage":
            STATE["zones"][idx] = {**z, **_compute_zone_metrics({**z, "status": "open"}, 95)}
        elif z.get("id") == "bar_central":
            STATE["zones"][idx] = {**z, **_compute_zone_metrics({**z, "status": "open"}, 91)}
    inc = {
        "id": f"inc_{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "type": "crowd_advisory",
        "severity": "critical",
        "title": "Capacitate Critică (95%) la Main Stage",
        "description": "Flux masiv înainte de headliner. Redirecționare spre Techno Tent și Chill Garden.",
        "affected_zone_id": "main_stage",
        "timestamp": _now_iso(),
        "resolved": False,
    }
    STATE["incidents"].insert(0, inc)
    return {"ok": True, "state": STATE}


@app.post("/api/admin/scenarios/weather-alert")
def scenario_weather_alert() -> dict[str, Any]:
    for idx, z in enumerate(STATE["zones"]):
        if z.get("id") == "main_stage":
            STATE["zones"][idx] = {**z, "status": "closed", "capacity_percent": 12, "wait_time_minutes": 0}
        elif z.get("id") == "techno_tent":
            STATE["zones"][idx] = {**z, **_compute_zone_metrics({**z, "status": "open"}, 94)}
    inc = {
        "id": f"inc_{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "type": "weather_alert",
        "severity": "critical",
        "title": "ALERTĂ METEO: Rafale de ploaie pe Main Stage",
        "description": "Main Stage este suspendată temporar. Adăpostiți-vă în Techno Tent (acoperit).",
        "affected_zone_id": "main_stage",
        "timestamp": _now_iso(),
        "resolved": False,
    }
    STATE["incidents"].insert(0, inc)
    return {"ok": True, "state": STATE}


@app.post("/api/admin/scenarios/headliner-delay")
def scenario_headliner_delay() -> dict[str, Any]:
    for idx, art in enumerate(STATE["lineup"]):
        if art.get("is_headliner") and art.get("stage_id") == "main_stage":
            STATE["lineup"][idx] = {
                **art,
                "status": "delayed_30m",
                "delay_minutes": 30,
                "start_time": "22:30",
                "end_time": "00:30",
            }
    inc = {
        "id": f"inc_{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "type": "schedule_change",
        "severity": "warning",
        "title": "HEADLINER DELAY: SOLARIS întârzie 30 min",
        "description": "Show-ul SOLARIS pe Main Stage a fost reprogramat pentru 22:30 - 00:30.",
        "affected_zone_id": "main_stage",
        "timestamp": _now_iso(),
        "resolved": False,
    }
    STATE["incidents"].insert(0, inc)
    return {"ok": True, "state": STATE}


@app.post("/api/admin/incidents")
def admin_add_incident(payload: IncidentCreatePayload) -> dict[str, Any]:
    inc = {
        "id": payload.id or f"inc_{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "type": payload.type,
        "severity": payload.severity,
        "title": payload.title,
        "description": payload.description,
        "affected_zone_id": payload.affected_zone_id,
        "timestamp": payload.timestamp or _now_iso(),
        "resolved": False,
    }
    STATE["incidents"].insert(0, inc)
    return {"ok": True, "incident": inc}


@app.post("/api/admin/simulator/tick")
def admin_simulator_tick(payload: SimulatorTickPayload) -> dict[str, Any]:
    # Actualizăm DOAR ocuparea, zonă cu zonă; păstrăm amenities, capacitate, coordonate etc.
    updates = {z["id"]: z for z in (payload.zones or []) if isinstance(z, dict) and "id" in z}
    for idx, z in enumerate(STATE["zones"]):
        u = updates.get(z.get("id"))
        if not u or z.get("status") == "closed":
            continue
        cap = u.get("capacity_percent", z.get("capacity_percent", 0))
        STATE["zones"][idx] = {**z, **_compute_zone_metrics(z, cap)}
    return {"ok": True, "zones": STATE["zones"]}


@app.post("/api/admin/reset")
def admin_reset() -> dict[str, Any]:
    global STATE
    STATE = _build_initial_state()
    return {"ok": True, "state": STATE}


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"ok": True, "llm_configured": bool(os.getenv("GEMINI_API_KEY")), "model": GEMINI_MODEL}


@app.get("/admin", include_in_schema=False)
def admin_panel() -> FileResponse:
    return FileResponse(BASE_DIR / "admin_panel.html")


def _fallback_reply(req: ChatRequest) -> ChatResponse:
    """Raspuns determinist din STATE, folosit cand LLM-ul sau reteaua nu raspund."""
    open_zones = [z for z in STATE["zones"] if z.get("status") != "closed" and z.get("type") != "service"]
    calm = sorted(open_zones, key=lambda z: z.get("capacity_percent", 100))[:2]
    active = [i for i in STATE["incidents"] if not i.get("resolved", False)]
    critical = [i for i in active if i.get("severity") == "critical"]
    delayed = [a for a in STATE["lineup"] if a.get("status") in ("delayed_15m", "delayed_30m", "cancelled")]

    parts = ["Asistentul AI e momentan indisponibil, iti dau situatia live."]
    if critical:
        parts.append(f"ATENTIE: {critical[0]['title']}.")
    if calm:
        parts.append("Zone mai linistite acum: " + ", ".join(f"{z['name']} ({z['capacity_percent']}%)" for z in calm) + ".")
    cards = [
        CardItem(title=z["name"], subtitle=f"Ocupare {z['capacity_percent']}% • asteptare ~{z.get('wait_time_minutes', 0)} min", badge="Recomandat")
        for z in calm
    ] + [
        CardItem(title=a["name"], subtitle=f"{a.get('stage_name', a['stage_id'])} • {a['start_time']}", badge="Anulat" if a["status"] == "cancelled" else f"+{a.get('delay_minutes', 0)} min")
        for a in delayed[:2]
    ]
    level: Literal["normal", "warning", "critical"] = "critical" if critical else ("warning" if delayed or any(i.get("severity") == "warning" for i in active) else "normal")
    return ChatResponse(reply=" ".join(parts), highlight_zone=calm[0]["id"] if calm else None, cards=cards, alert_level=level)


@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    try:
        return _chat_llm(req)
    except Exception as exc:  # cheie lipsa, model invalid, retea cazuta, raspuns invalid
        log.warning("LLM indisponibil, folosesc fallback: %s", exc)
        return _fallback_reply(req)


def _chat_llm(req: ChatRequest) -> ChatResponse:
    client = _get_client()
    prompt = f"Locatia utilizatorului: {req.user_location}\nMesaj: {req.message}"

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            tools=TOOLS,
            response_mime_type="application/json",
            response_schema=ChatResponse,
        ),
    )

    if response.parsed:
        return response.parsed
    return ChatResponse(
        reply=response.text or "Nu am putut genera un răspuns acum.",
        highlight_zone=None,
        cards=[],
        alert_level="normal",
    )
