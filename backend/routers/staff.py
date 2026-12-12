"""Rute de staff (cer token cu rol staff sau admin). Rutele concrete vin cu add-ops-engine / add-staff-interface."""
from __future__ import annotations

from fastapi import APIRouter, Depends

from app.security import require_staff

router = APIRouter(dependencies=[Depends(require_staff)])
