# Database and migrations

The backend talks to PostgreSQL through **SQLAlchemy**, and the table layout is
managed with **Alembic** migrations. Never change the tables by hand (in
pgAdmin, say): write a migration so every machine ends up with the same
database.

## Where things live (`customer-registration-app/backend/`)

| Path | Purpose |
| --- | --- |
| `app/models.py` | The tables as Python classes (`Customer`). |
| `app/database.py` | The connection (engine) and the per-request session. |
| `app/migrations.py` | Runs migrations from Python; called when the API starts. |
| `migrations/versions/` | One file per schema change, in order. |
| `alembic.ini`, `migrations/env.py` | Alembic settings. The database URL comes from `.env`. |

## Day to day

The API applies pending migrations by itself on start-up, so after pulling new
code you only restart it. To run them manually, from `backend/` with the venv
active:

```bash
alembic upgrade head       # apply everything pending
alembic current            # which version is this database at?
alembic check              # do the models and the database agree?
```

## Changing the schema

1. Edit the class in `app/models.py` (for example add a column).
2. Draft the migration: `alembic revision --autogenerate -m "add deleted_at"`.
3. **Read the generated file in `migrations/versions/`** and fix it if needed.
   Autogenerate is a draft, not a guarantee. Adding a NOT NULL column to a
   table that has rows needs a default or a two-step migration.
4. Apply it (`alembic upgrade head`), run `pytest`, and commit the migration
   together with the model change.

Do not edit a migration that has already been merged; add a new one instead.

## Databases that existed before Alembic

Migration `0001` creates `customers` only if it is missing. An existing local
database (created by the old `init_db.py`) is therefore left untouched and is
simply recorded as being at version `0001`. Its data is not modified.

## Tests

`pytest` uses a separate `customer_registration_test` database on the same
server, created automatically and brought up to date with the same migrations,
so the migrations themselves are exercised on every test run.
