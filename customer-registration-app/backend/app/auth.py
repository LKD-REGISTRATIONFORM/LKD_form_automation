import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Optional

from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import Header, HTTPException, status

from app.config import EMPLOYEE_CREDENTIALS, SESSION_EXPIRY_HOURS

hasher = PasswordHasher(type=Type.ID)


@dataclass
class SessionData:
    token: str
    employee_id: str
    created_at: datetime
    expires_at: datetime


class SessionStore:
    """Random in-memory server session store with expiry."""

    def __init__(self):
        self._sessions: dict[str, SessionData] = {}

    def create_session(
        self, employee_id: str, duration_hours: int = SESSION_EXPIRY_HOURS
    ) -> SessionData:
        token = secrets.token_urlsafe(32)
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(hours=duration_hours)
        session = SessionData(
            token=token,
            employee_id=employee_id,
            created_at=now,
            expires_at=expires_at,
        )
        self._sessions[token] = session
        return session

    def get_session(self, token: str) -> Optional[SessionData]:
        session = self._sessions.get(token)
        if not session:
            return None
        now = datetime.now(timezone.utc)
        if now >= session.expires_at:
            self._sessions.pop(token, None)
            return None
        return session

    def delete_session(self, token: str) -> bool:
        return self._sessions.pop(token, None) is not None

    def clear(self) -> None:
        """Clear all sessions (useful for test resets)."""
        self._sessions.clear()


session_store = SessionStore()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against an Argon2id hash."""
    try:
        return hasher.verify(hashed_password, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def authenticate_employee(employee_id: str, password: str) -> Optional[str]:
    """Verify employee ID and password against predefined credentials."""
    stored_hash = EMPLOYEE_CREDENTIALS.get(employee_id)
    if not stored_hash:
        return None
    if verify_password(password, stored_hash):
        return employee_id
    return None


def extract_token(
    authorization: Optional[str] = None,
    x_session_token: Optional[str] = None,
) -> Optional[str]:
    """Extract session token from Authorization: Bearer or X-Session-Token header."""
    if authorization:
        parts = authorization.strip().split()
        if len(parts) == 2 and parts[0].lower() == "bearer":
            return parts[1]
        if len(parts) == 1:
            return parts[0]
    if x_session_token:
        return x_session_token.strip()
    return None


def get_current_session(
    authorization: Optional[str] = Header(None),
    x_session_token: Optional[str] = Header(None),
) -> SessionData:
    """Shared authentication dependency for protected endpoints."""
    token = extract_token(authorization=authorization, x_session_token=x_session_token)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    session = session_store.get_session(token)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return session
