from app.core.config import settings


def check_database_health() -> dict[str, str]:
    """Check PostgreSQL + PostGIS connectivity when DATABASE_URL is configured."""
    if not settings.database_url:
        return {"mode": "in_memory", "status": "ok"}
    try:
        import psycopg  # pragma: no cover - requires live Postgres

        dsn = settings.database_url.replace("postgresql+psycopg://", "postgresql://")
        with psycopg.connect(dsn, connect_timeout=3) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        return {"mode": "postgresql_postgis", "status": "ok"}
    except Exception as exc:  # pragma: no cover
        return {"mode": "postgresql_postgis", "status": f"error: {exc}"}
