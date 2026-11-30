from datetime import datetime, timedelta, timezone
from unittest.mock import patch
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.auth import SessionData, session_store
from app.main import app

LOGIN_URL = "/api/v1/auth/login"
LOGOUT_URL = "/api/v1/auth/logout"
SESSION_URL = "/api/v1/auth/session"
CUSTOMERS_URL = "/api/v1/customers"


@pytest.fixture
def unauthenticated_client():
    with patch("app.main.run_migrations"):
        yield TestClient(app, raise_server_exceptions=False)


@pytest.fixture(autouse=True)
def clean_sessions():
    """Ensure clean session state for each test."""
    session_store.clear()
    yield
    session_store.clear()


class TestLogin:
    def test_valid_login_returns_token_and_expiry(self, unauthenticated_client):
        response = unauthenticated_client.post(
            LOGIN_URL,
            json={"employee_id": "EMP101", "password": "LkdPass@101"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert len(data["token"]) > 20
        assert data["employee_id"] == "EMP101"
        assert "expires_at" in data

        # Session should now exist in the session store
        session = session_store.get_session(data["token"])
        assert session is not None
        assert session.employee_id == "EMP101"

    def test_valid_login_for_another_employee(self, unauthenticated_client):
        response = unauthenticated_client.post(
            LOGIN_URL,
            json={"employee_id": "EMP105", "password": "LkdPass@105"},
        )
        assert response.status_code == 200
        assert response.json()["employee_id"] == "EMP105"

    def test_invalid_employee_id(self, unauthenticated_client):
        response = unauthenticated_client.post(
            LOGIN_URL,
            json={"employee_id": "UNKNOWN_EMP", "password": "LkdPass@101"},
        )
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid employee ID or password"

    def test_invalid_password(self, unauthenticated_client):
        response = unauthenticated_client.post(
            LOGIN_URL,
            json={"employee_id": "EMP101", "password": "WrongPassword!"},
        )
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid employee ID or password"

    def test_missing_credentials(self, unauthenticated_client):
        response = unauthenticated_client.post(LOGIN_URL, json={})
        assert response.status_code == 422


class TestCurrentSession:
    def test_session_endpoint_with_valid_token(self, unauthenticated_client):
        session = session_store.create_session("EMP102")
        response = unauthenticated_client.get(
            SESSION_URL,
            headers={"Authorization": f"Bearer {session.token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["employee_id"] == "EMP102"
        assert "expires_at" in data
        assert "created_at" in data

    def test_session_endpoint_with_x_session_token_header(self, unauthenticated_client):
        session = session_store.create_session("EMP103")
        response = unauthenticated_client.get(
            SESSION_URL,
            headers={"X-Session-Token": session.token},
        )
        assert response.status_code == 200
        assert response.json()["employee_id"] == "EMP103"

    def test_session_endpoint_unauthenticated(self, unauthenticated_client):
        response = unauthenticated_client.get(SESSION_URL)
        assert response.status_code == 401
        assert response.json()["detail"] == "Authentication required"


class TestLogout:
    def test_logout_invalidates_session(self, unauthenticated_client):
        # 1. Login and get token
        login_resp = unauthenticated_client.post(
            LOGIN_URL,
            json={"employee_id": "EMP101", "password": "LkdPass@101"},
        )
        token = login_resp.json()["token"]

        # 2. Token works
        me_resp = unauthenticated_client.get(
            SESSION_URL,
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_resp.status_code == 200

        # 3. Logout
        logout_resp = unauthenticated_client.post(
            LOGOUT_URL,
            headers={"Authorization": f"Bearer {token}"},
        )
        assert logout_resp.status_code == 200
        assert logout_resp.json()["message"] == "Logged out successfully"

        # 4. Token is now invalid
        me_after_resp = unauthenticated_client.get(
            SESSION_URL,
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_after_resp.status_code == 401
        assert me_after_resp.json()["detail"] == "Invalid or expired session"

    def test_logout_unauthenticated(self, unauthenticated_client):
        response = unauthenticated_client.post(LOGOUT_URL)
        assert response.status_code == 401


class TestExpiredSession:
    def test_expired_session_returns_401_and_cleans_up(self, unauthenticated_client):
        # Create an already expired session
        expired_time = datetime.now(timezone.utc) - timedelta(minutes=5)
        created_time = expired_time - timedelta(hours=8)
        expired_session = SessionData(
            token="expired-token-123",
            employee_id="EMP101",
            created_at=created_time,
            expires_at=expired_time,
        )
        session_store._sessions["expired-token-123"] = expired_session

        response = unauthenticated_client.get(
            SESSION_URL,
            headers={"Authorization": "Bearer expired-token-123"},
        )
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid or expired session"

        # Expired token should be cleared from in-memory store
        assert "expired-token-123" not in session_store._sessions


class TestProtectedCustomerEndpoints:
    def test_customer_list_requires_auth(self, unauthenticated_client):
        response = unauthenticated_client.get(CUSTOMERS_URL)
        assert response.status_code == 401

    def test_customer_create_requires_auth(self, unauthenticated_client, customer_payload):
        response = unauthenticated_client.post(CUSTOMERS_URL, json=customer_payload)
        assert response.status_code == 401

    def test_customer_get_requires_auth(self, unauthenticated_client):
        response = unauthenticated_client.get(f"{CUSTOMERS_URL}/{uuid4()}")
        assert response.status_code == 401

    def test_customer_update_requires_auth(self, unauthenticated_client, customer_payload):
        response = unauthenticated_client.put(
            f"{CUSTOMERS_URL}/{uuid4()}", json=customer_payload
        )
        assert response.status_code == 401

    def test_customer_delete_requires_auth(self, unauthenticated_client):
        response = unauthenticated_client.delete(f"{CUSTOMERS_URL}/{uuid4()}")
        assert response.status_code == 401

    def test_invalid_token_returns_401(self, unauthenticated_client):
        response = unauthenticated_client.get(
            CUSTOMERS_URL,
            headers={"Authorization": "Bearer invalid_nonexistent_token"},
        )
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid or expired session"


class TestPublicEndpoints:
    def test_root_is_public(self, unauthenticated_client):
        response = unauthenticated_client.get("/")
        assert response.status_code == 200

    def test_health_is_public(self, unauthenticated_client):
        response = unauthenticated_client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}
