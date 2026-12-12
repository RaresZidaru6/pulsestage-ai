"""Schema inițială (tabelele din design.md)."""
from sqlmodel import SQLModel

from .. import models  # noqa: F401  (înregistrează tabelele)


def upgrade(conn) -> None:  # noqa: ANN001
    SQLModel.metadata.create_all(conn)
