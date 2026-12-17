"""Application settings loaded from environment variables or root .env."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
BACKEND_ENV_PATH = Path(__file__).resolve().parents[1] / ".env"

_WEAK_SECRETS = {
    "dev-only-change-this-secret-at-least-32-chars",
    "replace-with-a-32-plus-char-random-secret",
    "replace-with-another-32-plus-char-random-secret",
    "change-me",
    "secret",
}


def _normalize_database_url(url: str) -> str:
    """Ensure PostgreSQL URLs use the psycopg v3 SQLAlchemy dialect."""
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


class Settings(BaseSettings):
    """Runtime configuration for Prakalp FastAPI service."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_ENV_PATH), str(BACKEND_ENV_PATH)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    database_url: str = (
        "postgresql+psycopg://prakalp:prakalp_dev@localhost:5435/prakalp"
    )
    jwt_secret: str = "dev-only-change-this-secret-at-least-32-chars"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440
    cors_origins: str = "http://localhost:3000"
    auto_init_db: bool = False
    auto_seed_demo: bool = False

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_db_url(cls, value: str) -> str:
        return _normalize_database_url(value)

    @model_validator(mode="after")
    def validate_security_settings(self) -> "Settings":
        env = (self.app_env or "development").strip().lower()
        secret = (self.jwt_secret or "").strip()
        if env in {"prod", "production"}:
            if len(secret) < 32 or secret.lower() in _WEAK_SECRETS:
                raise ValueError("JWT_SECRET must be a strong secret (>=32 chars) in production.")
            if self.auto_seed_demo:
                raise ValueError("AUTO_SEED_DEMO must be false in production.")
        else:
            if len(secret) < 16:
                raise ValueError("JWT_SECRET is too short.")
        return self

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
