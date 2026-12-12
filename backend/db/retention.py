"""Retenție: șterge planurile și cererile de ajutor expirate; agregatele rămân."""
from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy import delete
from sqlmodel import Session

from .models import HelpRequest, Plan


def purge_expired(session: Session, now: datetime, retention_hours: float = 24) -> dict[str, int]:
    """`now` e UTC naiv, dat de ceasul injectabil al store-ului."""
    cutoff = now - timedelta(hours=retention_hours)
    plans = session.exec(delete(Plan).where(Plan.updated_at < cutoff))  # type: ignore[arg-type]
    helps = session.exec(delete(HelpRequest).where(HelpRequest.at < cutoff))  # type: ignore[arg-type]
    return {"plans": plans.rowcount or 0, "help_requests": helps.rowcount or 0}
