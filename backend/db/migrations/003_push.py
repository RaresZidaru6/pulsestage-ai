"""Migrația 003: tabela `push_subscriptions` (Web Push, abonamente anonime cu retenție)."""
from sqlmodel import SQLModel

from .. import models  # noqa: F401  (înregistrează tabelele)


def upgrade(conn) -> None:  # noqa: ANN001
    # create_all cu checkfirst: creează doar tabelele lipsă, deci e sigur și pe baze deja migrate.
    SQLModel.metadata.create_all(conn, tables=[models.PushSubscription.__table__])
