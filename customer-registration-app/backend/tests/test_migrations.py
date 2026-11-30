from alembic import command
from alembic.config import Config

from app.migrations import BACKEND_DIR


def test_models_and_migrations_agree():
    """Fails if someone changes app/models.py without writing a migration.

    (`alembic check` raises when the models differ from the migrated database.)
    """
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))

    command.check(config)
