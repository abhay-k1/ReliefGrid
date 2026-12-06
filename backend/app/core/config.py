from pydantic import BaseModel


class Settings(BaseModel):
    app_name: str = "ReliefGrid API"
    version: str = "0.1.0"
    environment: str = "local"
    api_prefix: str = "/api/v1"


settings = Settings()
