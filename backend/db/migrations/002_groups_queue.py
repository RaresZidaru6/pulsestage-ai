"""Grupuri cu cod și coadă virtuală (tabelele groups, group_members, queue_tickets).

Tabelele noi se creează idempotent (create_all sare peste cele existente); migrația e aditivă.
"""
from sqlmodel import SQLModel

from .. import models  # noqa: F401  (înregistrează tabelele)


def upgrade(conn) -> None:  # noqa: ANN001
    SQLModel.metadata.create_all(conn)
