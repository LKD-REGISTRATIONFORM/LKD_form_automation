from uuid import uuid4

from sqlalchemy import text

from app.database import engine

URL = "/api/v1/customers"


def _count():
    with engine.connect() as connection:
        return connection.execute(text("SELECT count(*) FROM customers")).scalar_one()


def test_create_uses_the_id_sent_by_the_client(client, customer_payload):
    wanted = str(uuid4())

    response = client.post(URL, json={**customer_payload, "id": wanted})

    assert response.status_code == 201
    assert response.json()["id"] == wanted
    assert client.get(f"{URL}/{wanted}").status_code == 200


def test_create_without_id_still_gets_a_generated_one(client, customer_payload):
    response = client.post(URL, json=customer_payload)

    assert response.status_code == 201
    assert response.json()["id"]


def test_repeating_a_request_does_not_create_a_duplicate(client, customer_payload):
    body = {**customer_payload, "id": str(uuid4())}

    first = client.post(URL, json=body)
    second = client.post(URL, json=body)

    assert first.status_code == 201
    assert second.status_code == 200          # "already have it"
    assert second.json() == first.json()      # same answer as the first time
    assert _count() == 1


def test_repeat_returns_the_original_even_if_the_body_differs(client, customer_payload):
    wanted = str(uuid4())
    client.post(URL, json={**customer_payload, "id": wanted})

    again = client.post(URL, json={**customer_payload, "id": wanted, "full_name": "Other"})

    assert again.status_code == 200
    assert again.json()["full_name"] == customer_payload["full_name"]
    assert _count() == 1


def test_malformed_id_is_rejected(client, customer_payload):
    response = client.post(URL, json={**customer_payload, "id": "not-a-uuid"})

    assert response.status_code == 422


def test_id_in_an_update_body_cannot_change_the_record(client, create_customer, customer_payload):
    created = create_customer()

    response = client.put(
        f"{URL}/{created['id']}", json={**customer_payload, "id": str(uuid4())}
    )

    assert response.status_code == 200
    assert response.json()["id"] == created["id"]
