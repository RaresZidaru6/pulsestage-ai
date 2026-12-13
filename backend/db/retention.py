"""Retenție: șterge planurile, cererile de ajutor, grupurile expirate și bonurile vechi; agregatele rămân."""
from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy import delete
from sqlmodel import Session, select

from .models import Group, GroupMember, HelpRequest, Plan, PushSubscription, QueueTicket


def purge_expired(session: Session, now: datetime, retention_hours: float = 24) -> dict[str, int]:
    """`now` e UTC naiv, dat de ceasul injectabil al store-ului."""
    cutoff = now - timedelta(hours=retention_hours)
    plans = session.exec(delete(Plan).where(Plan.updated_at < cutoff))  # type: ignore[arg-type]
    helps = session.exec(delete(HelpRequest).where(HelpRequest.at < cutoff))  # type: ignore[arg-type]
    return {"plans": plans.rowcount or 0, "help_requests": helps.rowcount or 0}


def purge_groups(session: Session, now: datetime) -> int:
    """Șterge membrii și grupurile cu `expires_at <= now` (membrii înainte, din cauza cheii străine)."""
    expired = select(Group.code).where(Group.expires_at <= now)  # type: ignore[arg-type]
    session.exec(delete(GroupMember).where(GroupMember.group_code.in_(expired)))  # type: ignore[attr-defined]
    res = session.exec(delete(Group).where(Group.expires_at <= now))  # type: ignore[arg-type]
    return res.rowcount or 0


def purge_queue_tickets(session: Session, before: datetime) -> int:
    """Șterge bonurile create înainte de `before`."""
    res = session.exec(delete(QueueTicket).where(QueueTicket.created_at < before))  # type: ignore[arg-type]
    return res.rowcount or 0


def purge_push_subscriptions(session: Session, now: datetime, retention_hours: float = 24) -> int:
    """Abonamentele Web Push neactualizate de mai mult de `retention_hours` expiră."""
    cutoff = now - timedelta(hours=retention_hours)
    res = session.exec(delete(PushSubscription).where(PushSubscription.updated_at < cutoff))  # type: ignore[arg-type]
    return res.rowcount or 0
