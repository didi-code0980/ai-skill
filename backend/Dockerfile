FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# System deps for bcrypt / cryptography wheels are bundled; nothing extra needed for slim.
COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY . .

EXPOSE 8080

# Alembic owns the schema — run `alembic upgrade head` (and optionally `python -m app.seed`)
# as a one-time job / entrypoint step BEFORE the app handles traffic, then serve:
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
