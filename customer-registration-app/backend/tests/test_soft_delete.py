
from sqlalchemy import text

from app.database import engine

URL = "/api/v1/customers"


def _row(customer_id):
    """Read the raw row, bypassing the API."""
    with engine.connect() as connection:
        return connection.execute(
            text("SELECT deleted_at, updated_at FROM customers WHERE id = :id"),
            {"id": customer_id},
        ).one_or_none()


def test_delete_keeps_the_row_but_marks_it_deleted(client, create_customer):
    created = create_customer()

    assert client.delete(f"{URL}/{created['id']}").status_code == 204

    row = _row(created["id"])
    assert row is not None            # still stored ...
    assert row.deleted_at is not None  # ... but marked as deleted


def test_deleted_customer_is_hidden_everywhere(client, create_customer, customer_payload):
    created = create_customer(full_name="Gone Person")
    client.delete(f"{URL}/{created['id']}")

    assert client.get(f"{URL}/{created['id']}").status_code == 404
    assert client.put(f"{URL}/{created['id']}", json=customer_payload).status_code == 404
    assert client.get(URL).json()["total"] == 0
    assert client.get(URL, params={"q": "Gone"}).json()["total"] == 0


def test_deleting_twice_is_404(client, create_customer):
    created = create_customer()
    client.delete(f"{URL}/{created['id']}")

    assert client.delete(f"{URL}/{created['id']}").status_code == 404


def test_delete_moves_updated_at(client, create_customer):
    created = create_customer()
    before = _row(created["id"]).updated_at

    client.delete(f"{URL}/{created['id']}")

    assert _row(created["id"]).updated_at > before
