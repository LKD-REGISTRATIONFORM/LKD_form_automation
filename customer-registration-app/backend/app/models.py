"""Database tables, described as Python classes (SQLAlchemy ORM).

The table layout is changed only through Alembic migrations (see migrations/),
never by editing the database by hand.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, Text, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """Parent class of every table; Alembic reads Base.metadata."""


class Customer(Base):
    __tablename__ = "customers"

    # The database enforces the allowed values too, as a last line of defence.
    # Keep these lists in step with the request validation in
    # schemas/customer.py.
    __table_args__ = (
        CheckConstraint(
            "gender IN ('Male', 'Female', 'Other')", name="customers_gender_check"
        ),
        CheckConstraint(
            "category IN ('SC', 'ST', 'OBC', 'NT', 'SBC', 'VJ', 'General')",
            name="customers_category_check",
        ),
    )

    # Internal ID for updates and synchronization. PostgreSQL generates it.
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )

    camp_date: Mapped[date] = mapped_column(Date)
    sr_no: Mapped[str] = mapped_column(Text)
    institution: Mapped[str] = mapped_column(Text)
    full_name: Mapped[str] = mapped_column(Text)
    date_of_birth: Mapped[date] = mapped_column(Date)
    gender: Mapped[str] = mapped_column(Text)
    caste: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(Text)
    religion: Mapped[str] = mapped_column(Text)
    standard_occupation: Mapped[str] = mapped_column(Text)
    mobile_no: Mapped[str] = mapped_column(Text)
    city_town: Mapped[str] = mapped_column(Text)
    district: Mapped[str] = mapped_column(Text)
    pincode: Mapped[str] = mapped_column(Text)
    aadhaar_number: Mapped[str] = mapped_column(Text)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    # Set when the record is deleted. The row is kept (not erased) so devices
    # that sync later can learn it was deleted.
    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
