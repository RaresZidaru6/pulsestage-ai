"""Constante și presupuneri ale motorului operațional (toate documentate, toate configurabile aici).

Datele care ar trebui să stea în `data/zones.json` (arie, personal, legături, alias-uri, praguri)
au aici valori de rezervă (`ZONE_GEO`, `LINKS`), folosite doar când zona nu le conține.
"""
from __future__ import annotations

STEP_MIN = 5                     # pasul simulării și al prognozei
HORIZONS: tuple[int, ...] = (15, 30, 60)
TAU_MIN = 25.0                   # constanta de timp cu care ocuparea urmărește ținta
DEFAULT_CLOCK_MIN = 20 * 60 + 15
DAY_MIN = 1440

WARN_DENSITY = 2.5               # pers/m²
CRIT_DENSITY = 3.0
TARGET_PCT = 80.0                # nivelul spre care încearcă redirecționarea să aducă zona
MIN_GROUP = 5                    # k-anonimitate pentru agregate/intenții

DEFAULT_COMPLIANCE = 0.6         # rata inițială de respectare a redirecționărilor
COMPLIANCE_PRIOR_N = 2           # câte observații „valorează” priorul
DEFAULT_PENETRATION = 0.10       # ponderea participanților care folosesc aplicația (presupunere)
INTENT_WEIGHT = 0.30             # greutatea intențiilor în țintă (doar grupuri >= MIN_GROUP)
STAFF_COUNT_WEIGHT = 0.5         # ponderea contorului staff în ocuparea observată
STAFF_COUNT_MAX_AGE_MIN = 10

BIAS_LIMIT_PP = 10.0
BIAS_WINDOW = 6
CALIBRATION_WINDOW = 12

WALK_M_PER_MIN = 72.0            # ~1,2 m/s
PARAMEDIC_M_PER_MIN = 100.0
CROWD_PENALTY_MIN = 0.6          # minute adăugate per segment prin zonă cu densitate >= 2,0
ALLOC_WINDOW_S = 15 * 60
WALK_WEIGHT = 1.5
ALLOC_JITTER_PP = 2.0            # variația per utilizator (± pp)

# Efectele deciziilor (presupuneri demo; afișate în panou)
EFFECT_RAMP_MIN = 15
EFFECT_PARAMS = {
    "playbook": {"delta_pct": -18.0, "duration_min": 30},
    "open_gate": {"delta_pct": -15.0, "duration_min": 60, "ramp_min": 10},
    "open_counter": {"delta_pct": -6.0, "duration_min": 60, "ramp_min": 10},
    "redirect": {"duration_min": 30},
    "schedule": {"delay_minutes": 15},
}
SCHEDULE_AFTER_PLAYBOOK_MIN = 10

# Arie, personal și alias-uri de rezervă (câmpuri propuse pentru seed: area_m2, staff, aliases)
ZONE_GEO: dict[str, dict] = {
    "main_stage": {"area_m2": 4700, "staff": {"security": 14, "medical": 2}, "aliases": ["scena principala", "scena mare", "main"]},
    "techno_tent": {"area_m2": 1450, "staff": {"security": 8, "medical": 1}, "aliases": ["techno", "cortul techno", "cort"]},
    "chill_garden": {"area_m2": 1200, "staff": {"security": 3, "medical": 0}, "aliases": ["chill", "gradina"]},
    "food_court_nord": {"area_m2": 800, "staff": {"security": 4, "medical": 0}, "aliases": ["food nord", "food court", "mancare", "food"]},
    "food_court_sud": {"area_m2": 800, "staff": {"security": 4, "medical": 0}, "aliases": ["food sud"]},
    "bar_central": {"area_m2": 380, "staff": {"security": 5, "medical": 0}, "aliases": ["bar"]},
    "medical_point": {"area_m2": 200, "staff": {"security": 1, "medical": 6}, "aliases": ["medical", "punct medical", "paramedici", "salvare"]},
    "gate_main": {"area_m2": 600, "staff": {"security": 10, "medical": 0}, "aliases": ["poarta", "intrare", "poarta principala"]},
}
DEFAULT_AREA_DIVISOR = 2.8       # arie = capacitate / 2,8 când lipsește (presupunere)

# Graful zonelor: (a, b, coridor_de_urgență). Doar nodurile existente în store sunt folosite.
LINKS: list[tuple[str, str, bool]] = [
    ("main_stage", "food_court_nord", False),
    ("main_stage", "bar_central", False),
    ("main_stage", "techno_tent", False),
    ("food_court_nord", "chill_garden", False),
    ("food_court_nord", "food_court_sud", False),
    ("chill_garden", "bar_central", False),
    ("bar_central", "techno_tent", False),
    ("bar_central", "medical_point", False),
    ("techno_tent", "medical_point", True),
    ("food_court_sud", "bar_central", False),
    ("gate_main", "main_stage", False),
    ("gate_main", "bar_central", False),
    ("gate_main", "medical_point", True),
]

# Prioruri „ediția anterioară” (demo): (minut din zi, pct), interpolare ciclică pe 24 h.
PRIOR_CURVES: dict[str, list[tuple[int, float]]] = {
    "food": [(0, 25), (3 * 60, 10), (12 * 60, 20), (17 * 60, 35), (19 * 60 + 30, 70), (21 * 60, 75), (22 * 60 + 30, 45)],
    "bar": [(4 * 60, 30), (17 * 60, 30), (20 * 60, 70), (22 * 60, 88), (0, 90), (2 * 60, 75)],
    "gate": [(4 * 60, 20), (15 * 60, 40), (17 * 60, 85), (19 * 60, 70), (21 * 60, 35), (0, 15), (2 * 60, 40)],
    "stage": [(4 * 60, 10), (17 * 60, 35), (20 * 60, 60), (23 * 60, 80), (2 * 60, 50)],
}
PRIOR_STAGE_WEIGHT = 0.15
PRIOR_OTHER_WEIGHT = 0.70

# Cuvinte-cheie de triaj (fără diacritice, litere mici): (tip, severitate, cuvinte)
TRIAGE_RULES: list[tuple[str, str, tuple[str, ...]]] = [
    ("fire", "critical", ("foc", "incendiu", "fum", "arde", "scanteie")),
    ("medical", "critical", ("inconstient", "nu respira", "convulsii", "sange", "stop cardiac", "resuscitare", "lesin", "lesinat")),
    ("medical", "warning", ("ranit", "ametit", "ameteala", "vomit", "se simte rau", "durere", "medic", "ambulanta", "deshidrat", "intepat", "intoxicat")),
    ("lost_child", "critical", ("copil pierdut", "copil disparut", "copil singur", "copilul meu")),
    ("security", "warning", ("bataie", "ceart", "agresiv", "furt", "cutit", "arma", "amenint", "hartuire", "scandal")),
    ("crowd", "warning", ("inghesuiala", "aglomerat", "calcat", "presiune", "mult prea multi", "se inghesuie", "panica", "bariera")),
    ("facility", "info", ("toalet", "defect", "curent", "lumina", "gunoi", "mizerie", "stricat")),
    ("lost_and_found", "info", ("pierdut", "gasit", "portofel", "telefon", "chei", "geanta", "rucsac")),
]
TRIAGE_DEDUP_MIN = 10

# ETA de ajutor: intervalul în jurul estimării (factori aplicați la ETA, presupunere demo)
HELP_ETA_LOW = 0.8
HELP_ETA_HIGH = 1.3
