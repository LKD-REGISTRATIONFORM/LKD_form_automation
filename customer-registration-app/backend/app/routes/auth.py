from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field

from app.auth import (
    SessionData,
    authenticate_employee,
    get_current_session,
    session_store,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


class LoginRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    employee_id: str = Field(min_length=1, description="Employee ID, e.g. EMP101")
    password: str = Field(min_length=1, description="Employee password")


class LoginResponse(BaseModel):
    token: str
    employee_id: str
    expires_at: datetime


class SessionInfoResponse(BaseModel):
    employee_id: str
    created_at: datetime
    expires_at: datetime


@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest):
    """Authenticate with employee credentials and obtain an in-memory session token."""
    emp_id = authenticate_employee(request.employee_id, request.password)
    if not emp_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid employee ID or password",
        )

    session = session_store.create_session(emp_id)
    return LoginResponse(
        token=session.token,
        employee_id=session.employee_id,
        expires_at=session.expires_at,
    )


@router.post("/logout")
def logout(session: Annotated[SessionData, Depends(get_current_session)]):
    """Invalidate the current server session."""
    session_store.delete_session(session.token)
    return {"message": "Logged out successfully"}


@router.get("/session", response_model=SessionInfoResponse)
@router.get("/me", response_model=SessionInfoResponse)
def get_session_info(session: Annotated[SessionData, Depends(get_current_session)]):
    """Return the currently authenticated employee session details."""
    return SessionInfoResponse(
        employee_id=session.employee_id,
        created_at=session.created_at,
        expires_at=session.expires_at,
    )
