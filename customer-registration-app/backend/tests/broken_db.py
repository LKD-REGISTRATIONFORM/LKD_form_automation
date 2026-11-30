"""Helper for tests that need the database to fail.

Replaces the per-request database session with one whose every operation
raises the same error a real outage would (SQLAlchemy's OperationalError).
"""

from contextlib import contextmanager

from sqlalchemy.exc import OperationalError

from app.database import get_db
from app.main import app


class BrokenSession:
    """Looks like a Session, but any method call fails."""

    def __getattr__(self, name):
        def fail(*args, **kwargs):
            raise OperationalError(
                "SELECT ...", {}, Exception("connection refused: secret-host")
            )

        return fail


@contextmanager
def database_down():
    """Inside this block every database operation in the API fails."""
    app.dependency_overrides[get_db] = lambda: BrokenSession()
    try:
        yield
    finally:
        app.dependency_overrides.pop(get_db, None)
