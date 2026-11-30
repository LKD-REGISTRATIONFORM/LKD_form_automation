import logging
from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.auth import get_current_session
from app.database import get_db
from app.models import Customer
from app.schemas.customer import CustomerCreate, CustomerList, CustomerOut

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix="/api/v1/customers",
    tags=["Customers"],
    dependencies=[Depends(get_current_session)],
)

# FastAPI gives every request its own database session (see app/database.py).
DbSession = Annotated[Session, Depends(get_db)]

# Columns a client can send. Used for both create and update so the two
# can never drift apart.
INPUT_COLUMNS = [
    "camp_date", "sr_no", "institution", "full_name", "date_of_birth",
    "gender", "caste", "category", "religion", "standard_occupation",
    "mobile_no", "city_town", "district", "pincode", "aadhaar_number",
]

# Every column we return for a customer (age is calculated, not stored).
OUTPUT_COLUMNS = ["id", *INPUT_COLUMNS, "created_at", "updated_at"]


def calculate_age(dob: date) -> int:
    """Age in full years. We never store age because it changes every year."""
    today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


def to_customer(row: Customer) -> dict:
    """Turn a database row into the API response shape."""
    data = {name: getattr(row, name) for name in OUTPUT_COLUMNS}
    data["age"] = calculate_age(row.date_of_birth)
    return data


def server_error(detail: str = "Database error") -> HTTPException:
    # Don't expose internal database details to API clients.
    # The real error is logged on the server by each route.
    return HTTPException(status_code=500, detail=detail)


def not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Customer not found")


@router.post("", status_code=status.HTTP_201_CREATED)
def add_customer(customer: CustomerCreate, db: DbSession):
    """Validate and save a new customer."""

    row = Customer(**customer.model_dump())

    try:
        db.add(row)
        db.commit()
    except SQLAlchemyError:
        logger.exception("Could not register customer")
        raise server_error("Could not register customer")

    return {
        "id": str(row.id),
        "full_name": row.full_name,
        "age": calculate_age(row.date_of_birth),
        "created_at": row.created_at,
    }


@router.get("", response_model=CustomerList)
def list_customers(
    db: DbSession,
    q: str | None = Query(
        None, description="Search in name, mobile number and Sr. No."
    ),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """List customers, newest first, with optional search and paging."""

    filters = []
    if q and q.strip():
        # Escape LIKE wildcards so a search for "50%" is taken literally.
        text = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{text}%"
        filters.append(
            or_(
                Customer.full_name.ilike(pattern, escape="\\"),
                Customer.mobile_no.ilike(pattern, escape="\\"),
                Customer.sr_no.ilike(pattern, escape="\\"),
            )
        )

    try:
        total = db.scalar(select(func.count()).select_from(Customer).where(*filters))
        rows = db.scalars(
            select(Customer)
            .where(*filters)
            .order_by(Customer.created_at.desc(), Customer.id)
            .limit(limit)
            .offset(offset)
        ).all()
    except SQLAlchemyError:
        logger.exception("Could not retrieve customers")
        raise server_error()

    return {
        "items": [to_customer(row) for row in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get("/{customer_id}", response_model=CustomerOut)
def get_customer(customer_id: UUID, db: DbSession):
    """Get one customer. A malformed id is rejected with 422 by FastAPI."""

    try:
        row = db.get(Customer, customer_id)
    except SQLAlchemyError:
        logger.exception("Could not retrieve customer")
        raise server_error()

    # Raised outside the try block so the generic handler can't swallow it.
    if row is None:
        raise not_found()
    return to_customer(row)


@router.put("/{customer_id}", response_model=CustomerOut)
def update_customer(customer_id: UUID, customer: CustomerCreate, db: DbSession):
    """Replace a customer's details. Send every field, as for a new customer."""

    try:
        row = db.get(Customer, customer_id)
        if row is not None:
            for name, value in customer.model_dump().items():
                setattr(row, name, value)
            # Set explicitly: sending identical data changes no column, and
            # we still want "last edited" to move.
            row.updated_at = func.now()
            db.commit()
            db.refresh(row)
    except SQLAlchemyError:
        logger.exception("Could not update customer")
        raise server_error()

    if row is None:
        raise not_found()
    return to_customer(row)


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(customer_id: UUID, db: DbSession):
    """Permanently delete a customer.

    This is a hard delete for now. Soft delete (needed for sync) is the next
    backend change.
    """

    try:
        row = db.get(Customer, customer_id)
        if row is not None:
            db.delete(row)
            db.commit()
    except SQLAlchemyError:
        logger.exception("Could not delete customer")
        raise server_error()

    if row is None:
        raise not_found()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
