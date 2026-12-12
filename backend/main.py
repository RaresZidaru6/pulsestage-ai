import json
import os
from pathlib import Path
from typing import Any, Literal

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

DEFAULT_ZONES = [
    {"name": "Main Stage", "crowd_percent": 65, "wait_minutes": 10, "status": "open"},
    {"name": "Techno Tent", "crowd_percent": 75, "wait_minutes": 5, "status": "open"},
    {"name": "Chill Garden", "crowd_percent": 25, "wait_minutes": 0, "status": "open"},
    {"name": "Food Court Nord", "crowd_percent": 50, "wait_minutes": 12, "status": "open"},
    {"name": "Bar Central", "crowd_percent": 80, "wait_minutes": 18, "status": "crowded"},
    {"name": "Medical Point", "crowd_percent": 10, "wait_minutes": 0, "status": "open"},
]

DEFAULT_LINEUP = [
    {"artist": "Neon Pulse", "stage": "Main Stage", "genre": "Electronic", "time": "20:00 - 21:30", "status": "on_time"},
    {"artist": "Subzero Grid", "stage": "Techno Tent", "genre": "Techno", "time": "21:00 - 22:30", "status": "on_time"},
    {"artist": "Echo Dunes", "stage": "Chill Garden", "genre": "Ambient", "time": "19:30 - 20:45", "status": "on_time"},
]

def _load_json(filename: str, fallback: Any) -> Any:
    path = DATA_DIR / filename
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            pass
    return json.loads(json.dumps(fallback))

STATE: dict[str, Any] = {
    "zones": _load_json("zones.json", DEFAULT_ZONES),
    "lineup": _load_json("lineup.json", DEFAULT_LINEUP),
    "incidents": _load_json("incidents.json", []),
}

app = FastAPI(title="PulseStage AI Backend")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatRequest(BaseModel):
    message: str
    user_location: str = "Main Stage"

class AdminUpdateRequest(BaseModel):
    zone_name: str | None = None
    crowd_percent: int | None = None
    wait_minutes: int | None = None
    zone_status: str | None = None
    artist_name: str | None = None
    artist_status: str | None = None
    incident_type: str | None = None
    incident_description: str | None = None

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
    """Returneaza starea curenta de aglomeratie, timpii de asteptare si statusul zonelor festivalului."""
    return {"zones": STATE["zones"]}

def search_lineup(query: str = "") -> dict[str, Any]:
    """Cauta artisti, scene, genuri muzicale si eventualele intarzieri din programul festivalului."""
    q = query.strip().lower()
    if not q:
        return {"lineup": STATE["lineup"]}
    matches = [
        item
        for item in STATE["lineup"]
        if q in str(item).lower()
    ]
    return {"lineup": matches if matches else STATE["lineup"]}

def report_lost_or_emergency(
    incident_type: str, description: str, location: str
) -> dict[str, Any]:
    """Inregistreaza un incident nou (urgenta medicala, persoana/obiect pierdut sau alerta) in sistem."""
    entry = {
        "type": incident_type,
        "description": description,
        "location": location,
    }
    STATE["incidents"].append(entry)
    return {"recorded": True, "incident": entry, "total_incidents": len(STATE["incidents"])}

TOOLS = [get_live_zones, search_lineup, report_lost_or_emergency]

SYSTEM_INSTRUCTION = """
Esti PulseStage AI, asistentul live al unui festival de muzica.
Raspunde clar, concis si util in limba romana.
Foloseste mereu tool-urile disponibile (get_live_zones, search_lineup, report_lost_or_emergency)
inainte sa raspunzi despre aglomeratie, cozi, artisti, program, obiecte pierdute sau urgente.
Daca este o urgenta medicala sau situatie critica, seteaza alert_level pe "critical".
Daca exista intarzieri, vreme rea sau aglomeratie mare, seteaza alert_level pe "warning".
Altfel seteaza alert_level pe "normal".
"""

def _get_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("Lipseste GEMINI_API_KEY din fisierul .env")
    return genai.Client(api_key=api_key)

@app.get("/api/state")
def get_state() -> dict[str, Any]:
    return STATE

@app.post("/api/admin/update")
def admin_update(req: AdminUpdateRequest) -> dict[str, Any]:
    if req.zone_name:
        for z in STATE["zones"]:
            if z.get("name", "").lower() == req.zone_name.lower():
                if req.crowd_percent is not None:
                    z["crowd_percent"] = req.crowd_percent
                if req.wait_minutes is not None:
                    z["wait_minutes"] = req.wait_minutes
                if req.zone_status is not None:
                    z["status"] = req.zone_status
    if req.artist_name and req.artist_status:
        for a in STATE["lineup"]:
            if a.get("artist", "").lower() == req.artist_name.lower():
                a["status"] = req.artist_status
    if req.incident_type and req.incident_description:
        STATE["incidents"].append({
            "type": req.incident_type,
            "description": req.incident_description,
            "location": req.zone_name or "General",
        })
    return {"ok": True, "state": STATE}

@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    client = _get_client()
    prompt = f"Locatia utilizatorului: {req.user_location}\nMesaj: {req.message}"

    response = client.models.generate_content(
        model="gemini-2.5-flash",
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
        reply=response.text or "Nu am putut genera un raspuns acum.",
        highlight_zone=None,
        cards=[],
        alert_level="normal",
    )