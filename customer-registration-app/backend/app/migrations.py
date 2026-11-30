"""Run Alembic migrations from Python (used when the API starts)."""

from pathlib import Path

from alembic import command
from alembic.config import Config

BACKEND_DIR = Path(__file__).resolve().parent.parent


def run_migrations() -> None:
    """Bring the database up to the latest version. Safe to run repeatedly."""
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    # Absolute path, so this works no matter where the API is started from.
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    command.upgrade(config, "head")
