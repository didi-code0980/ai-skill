# Skill Matrix API — developer shortcuts.
# On Windows, run these targets via `make` (Git Bash / WSL) or copy the command.

.PHONY: install migrate downgrade revision seed seed-demo dev test

install:
	pip install -r requirements.txt

# Apply all migrations (creates every table). Alembic OWNS the schema.
migrate:
	alembic upgrade head

# Roll back the most recent migration.
downgrade:
	alembic downgrade -1

# Create a new migration:  make revision m="add foo table"
revision:
	alembic revision -m "$(m)"

# Seed baseline data (idempotent). Add demo taxonomy with seed-demo.
seed:
	python -m app.seed

seed-demo:
	python -m app.seed --demo

# Run the dev server with autoreload (port 8080).
dev:
	uvicorn app.main:app --reload --port 8080

test:
	pytest -q
