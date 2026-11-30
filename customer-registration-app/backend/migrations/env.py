"""Alembic environment: connects to the same database as the API."""

from alembic import context

from app.database import engine
from app.models import Base

# Alembic compares this with the real database to draft migrations.
target_metadata = Base.metadata


def run_migrations_online() -> None:
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


run_migrations_online()
