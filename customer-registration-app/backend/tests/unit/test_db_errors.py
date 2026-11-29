"""Tests for database error handling and logging across all customer routes.

Each route must:
  - return HTTP 500 when the database connection fails,
  - log the original exception via logger.exception(), and
  - return the correct user-facing error message:
      POST  → "Could not register customer"
      others → "Database error"
"""

import logging
from unittest.mock import patch
from uuid import uuid4

import psycopg
import pytest

URL = "/api/v1/customers"
FAKE_ID = str(uuid4())


def _db_fails():
    """Patch target: makes get_db_connection raise a database error."""
    return patch(
        "app.routes.customers.get_db_connection",
        side_effect=psycopg.OperationalError("connection refused"),
    )


# ── POST /api/v1/customers ──────────────────────────────────────────

class TestPostDbError:

    def test_returns_500(self, client, customer_payload):
        with _db_fails():
            response = client.post(URL, json=customer_payload)
        assert response.status_code == 500

    def test_returns_registration_message(self, client, customer_payload):
        with _db_fails():
            body = client.post(URL, json=customer_payload).json()
        assert body["detail"] == "Could not register customer"

    def test_logs_exception(self, client, customer_payload, caplog):
        with _db_fails(), caplog.at_level(logging.ERROR, logger="app.routes.customers"):
            client.post(URL, json=customer_payload)
        assert "Could not register customer" in caplog.text


# ── GET /api/v1/customers (list) ─────────────────────────────────────

class TestListDbError:

    def test_returns_500(self, client):
        with _db_fails():
            response = client.get(URL)
        assert response.status_code == 500

    def test_returns_generic_message(self, client):
        with _db_fails():
            body = client.get(URL).json()
        assert body["detail"] == "Database error"

    def test_logs_exception(self, client, caplog):
        with _db_fails(), caplog.at_level(logging.ERROR, logger="app.routes.customers"):
            client.get(URL)
        assert "Could not retrieve customers" in caplog.text


# ── GET /api/v1/customers/{id} (single) ──────────────────────────────

class TestGetDbError:

    def test_returns_500(self, client):
        with _db_fails():
            response = client.get(f"{URL}/{FAKE_ID}")
        assert response.status_code == 500

    def test_returns_generic_message(self, client):
        with _db_fails():
            body = client.get(f"{URL}/{FAKE_ID}").json()
        assert body["detail"] == "Database error"

    def test_logs_exception(self, client, caplog):
        with _db_fails(), caplog.at_level(logging.ERROR, logger="app.routes.customers"):
            client.get(f"{URL}/{FAKE_ID}")
        assert "Could not retrieve customer" in caplog.text


# ── PUT /api/v1/customers/{id} ────────────────────────────────────────

class TestPutDbError:

    def test_returns_500(self, client, customer_payload):
        with _db_fails():
            response = client.put(f"{URL}/{FAKE_ID}", json=customer_payload)
        assert response.status_code == 500

    def test_returns_generic_message(self, client, customer_payload):
        with _db_fails():
            body = client.put(f"{URL}/{FAKE_ID}", json=customer_payload).json()
        assert body["detail"] == "Database error"

    def test_logs_exception(self, client, customer_payload, caplog):
        with _db_fails(), caplog.at_level(logging.ERROR, logger="app.routes.customers"):
            client.put(f"{URL}/{FAKE_ID}", json=customer_payload)
        assert "Could not update customer" in caplog.text


# ── DELETE /api/v1/customers/{id} ─────────────────────────────────────

class TestDeleteDbError:

    def test_returns_500(self, client):
        with _db_fails():
            response = client.delete(f"{URL}/{FAKE_ID}")
        assert response.status_code == 500

    def test_returns_generic_message(self, client):
        with _db_fails():
            body = client.delete(f"{URL}/{FAKE_ID}").json()
        assert body["detail"] == "Database error"

    def test_logs_exception(self, client, caplog):
        with _db_fails(), caplog.at_level(logging.ERROR, logger="app.routes.customers"):
            client.delete(f"{URL}/{FAKE_ID}")
        assert "Could not delete customer" in caplog.text

