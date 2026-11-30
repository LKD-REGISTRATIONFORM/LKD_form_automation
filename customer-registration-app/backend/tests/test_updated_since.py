import time

URL = "/api/v1/customers"


def _names(response):
    return sorted(item["full_name"] for item in response.json()["items"])


def _pause():
    # Timestamps come from the database clock; make sure the next change is later.
    time.sleep(0.05)


def test_returns_only_customers_changed_after_the_time(client, create_customer):
    old = create_customer(full_name="Old", sr_no="1")
    cutoff = client.get(f"{URL}/{old['id']}").json()["updated_at"]
    _pause()
    create_customer(full_name="New", sr_no="2")

    response = client.get(URL, params={"updated_since": cutoff})

    assert _names(response) == ["New"]


def test_includes_edited_customers(client, create_customer, customer_payload):
    created = create_customer(full_name="Before")
    cutoff = client.get(f"{URL}/{created['id']}").json()["updated_at"]
    _pause()
    client.put(f"{URL}/{created['id']}", json={**customer_payload, "full_name": "After"})

    assert _names(client.get(URL, params={"updated_since": cutoff})) == ["After"]


def test_includes_deleted_customers_with_deleted_at(client, create_customer):
    created = create_customer(full_name="Doomed")
    cutoff = client.get(f"{URL}/{created['id']}").json()["updated_at"]
    _pause()
    client.delete(f"{URL}/{created['id']}")

    items = client.get(URL, params={"updated_since": cutoff}).json()["items"]

    assert [item["full_name"] for item in items] == ["Doomed"]
    assert items[0]["deleted_at"] is not None


def test_normal_list_has_no_deleted_at(client, create_customer):
    create_customer()

    assert client.get(URL).json()["items"][0]["deleted_at"] is None


def test_time_without_timezone_is_read_as_utc(client, create_customer):
    create_customer()

    response = client.get(URL, params={"updated_since": "2000-01-01T00:00:00"})

    assert response.json()["total"] == 1


def test_a_future_time_returns_nothing(client, create_customer):
    create_customer()

    response = client.get(URL, params={"updated_since": "2999-01-01T00:00:00Z"})

    assert response.json()["total"] == 0


def test_invalid_time_is_rejected(client):
    assert client.get(URL, params={"updated_since": "yesterday"}).status_code == 422


def test_can_be_combined_with_search(client, create_customer):
    create_customer(full_name="Asha", sr_no="1")
    create_customer(full_name="Rahul", sr_no="2")

    response = client.get(
        URL, params={"updated_since": "2000-01-01T00:00:00Z", "q": "asha"}
    )

    assert _names(response) == ["Asha"]
