import os
from pydantic import BaseModel


class Settings(BaseModel):
    app_name: str = "ReliefGrid API"
    version: str = "0.2.0"
    environment: str = os.getenv("RELIEFGRID_ENV", "local")
    api_prefix: str = "/api/v1"
    database_url: str | None = os.getenv("DATABASE_URL")
    jwt_secret: str = os.getenv("JWT_SECRET", "dev-only-change-in-production-32bytes")
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = int(os.getenv("JWT_EXPIRE_MINUTES", "480"))
    cors_origins: list[str] = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,https://reliefgrid.pages.dev",
        ).split(",")
        if o.strip()
    ]
    n8n_webhook_secret: str = os.getenv("N8N_WEBHOOK_SECRET", "dev-n8n-secret")
    llm_api_key: str | None = os.getenv("OPENAI_API_KEY") or os.getenv("GEMINI_API_KEY")


settings = Settings()
