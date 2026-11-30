"""add customers.deleted_at for soft delete

Revision ID: 0002
Revises: 0001
"""
import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # NULL means "not deleted", so every existing row stays visible.
    op.add_column(
        "customers",
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    # Note: rows that were soft-deleted become visible again.
    op.drop_column("customers", "deleted_at")
