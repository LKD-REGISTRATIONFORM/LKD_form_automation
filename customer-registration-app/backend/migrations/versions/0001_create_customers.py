"""create the customers table

Revision ID: 0001
Revises:
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Databases created before Alembic was added (e.g. every developer's local
    # one) already have this exact table. Skip creating it so they simply get
    # recorded as being at version 0001.
    if sa.inspect(op.get_bind()).has_table("customers"):
        return

    op.create_table(
        "customers",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column("camp_date", sa.Date(), nullable=False),
        sa.Column("sr_no", sa.Text(), nullable=False),
        sa.Column("institution", sa.Text(), nullable=False),
        sa.Column("full_name", sa.Text(), nullable=False),
        sa.Column("date_of_birth", sa.Date(), nullable=False),
        sa.Column("gender", sa.Text(), nullable=False),
        sa.Column("caste", sa.Text(), nullable=False),
        sa.Column("category", sa.Text(), nullable=False),
        sa.Column("religion", sa.Text(), nullable=False),
        sa.Column("standard_occupation", sa.Text(), nullable=False),
        sa.Column("mobile_no", sa.Text(), nullable=False),
        sa.Column("city_town", sa.Text(), nullable=False),
        sa.Column("district", sa.Text(), nullable=False),
        sa.Column("pincode", sa.Text(), nullable=False),
        sa.Column("aadhaar_number", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "gender IN ('Male', 'Female', 'Other')", name="customers_gender_check"
        ),
        sa.CheckConstraint(
            "category IN ('SC', 'ST', 'OBC', 'NT', 'SBC', 'VJ', 'General')",
            name="customers_category_check",
        ),
    )


def downgrade() -> None:
    op.drop_table("customers")
