"""A database failure must give a safe 500 and be logged on the server."""

import psycopg
import pytest

URL = "/api/v1/customers"
SOME_ID = "00000000-0000-0000-0000-000000000000"


@pytest.fixture
def broken_database(monkeypatch):
    def fail(*args, **kwargs):
        raise psycopg.OperationalError("connection refused: secret-host")

    monkeypatch.setattr("app.routes.customers.get_db_connection", fail)


def test_create_failure_message(client, broken_database, customer_payload, caplog):
    response = client.post(URL, json=customer_payload)

    assert response.status_code == 500
    assert response.json() == {"detail": "Could not register customer"}
    assert "secret-host" not in response.text      # nothing internal leaks
    assert any(r.exc_info for r in caplog.records)  # but it was logged


@pytest.mark.parametrize(
    "method, path",
    [
        ("get", URL),
        ("get", f"{URL}/{SOME_ID}"),
        ("delete", f"{URL}/{SOME_ID}"),
    ],
)
def test_other_routes_do_not_claim_registration_failed(
    client, broken_database, method, path, caplog
):
    response = client.request(method, path)

    assert response.status_code == 500
    assert response.json() == {"detail": "Database error"}
    assert any(r.exc_info for r in caplog.records)


def test_update_failure_message(client, broken_database, customer_payload):
    response = client.put(f"{URL}/{SOME_ID}", json=customer_payload)

    assert response.status_code == 500
    assert response.json() == {"detail": "Database error"}
