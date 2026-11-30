"""Database engine and sessions (SQLAlchemy).

Everything that talks to PostgreSQL goes through here, so the connection
settings live in exactly one place.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.config import DATABASE_URL

# .env uses the plain "postgresql://" form. Plain "postgresql://" would make
# SQLAlchemy look for the older psycopg2 driver, so we ask for psycopg 3.
_url = make_url(DATABASE_URL).set(drivername="postgresql+psycopg")

# pool_pre_ping checks a pooled connection is still alive before using it, so
# a database restart does not leave the API with dead connections.
engine = create_engine(_url, pool_pre_ping=True)

SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one session per request, always closed afterwards.

    Nothing is saved unless a route calls session.commit(); closing the
    session rolls back anything left unfinished.
    """
    with SessionLocal() as session:
        yield session


def check_db_connection() -> bool:
    """Return True if PostgreSQL can execute a simple query."""
    try:
        with engine.connect() as connection:
            return connection.execute(text("SELECT 1")).scalar_one() == 1
    except SQLAlchemyError:
        return False
