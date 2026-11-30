"""Conftest for unit tests that don't need a live database.

The parent tests/conftest.py connects to PostgreSQL at import time,
which makes it impossible to run tests when the database is offline.
This conftest provides a TestClient without touching the database at all.
"""

import os
from unittest.mock import patch

# Set a dummy DATABASE_URL before app.config is imported so the
# RuntimeError("DATABASE_URL is missing") is never raised.
# No actual connection is made because every test patches get_db_connection.
os.environ.setdefault(
    "DATABASE_URL",
    "postgresql://fake:fake@localhost:5432/fake",
)

import psycopg  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.auth import session_store  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
def client():
    # Patch create_tables so the TestClient lifespan doesn't try to
    # connect to a real database on startup.
    session = session_store.create_session("EMP101")
    with patch("app.main.create_tables"):
        yield TestClient(
            app,
            raise_server_exceptions=False,
            headers={"Authorization": f"Bearer {session.token}"},
        )


@pytest.fixture
def customer_payload():
    """A valid request body matching the one in the integration conftest."""
    return {
        "camp_date": "2026-10-29",
        "sr_no": "101",
        "institution": "Government Polytechnic Nagpur",
        "full_name": "Rahul Ramesh Deshmukh",
        "date_of_birth": "2006-09-14",
        "gender": "Male",
        "caste": "Kunbi",
        "category": "OBC",
        "religion": "Hindu",
        "standard_occupation": "Student",
        "mobile_no": "9876543210",
        "city_town": "Nagpur",
        "district": "Nagpur",
        "pincode": "440010",
        "aadhaar_number": "123456789012",
    }
