from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash"
    GEMINI_LIVE_MODEL: str = "gemini-3.1-flash-live-preview"
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-001"

    STORAGE_DIR: str = "../storage"
    SQLITE_DB_PATH: str = "../storage/db/ab9arino.db"
    CHROMA_PERSIST_DIR: str = "../storage/chroma"

    MAX_UPLOAD_SIZE_MB: int = 25
    ALLOWED_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    GOOGLE_CLIENT_ID: str = ""
    AUTH_SECRET_KEY: str = "ab9arino-local-dev-secret-change-me"
    ADMIN_EMAILS: str = ""

    @property
    def admin_emails_set(self) -> set[str]:
        return {e.strip().lower() for e in self.ADMIN_EMAILS.split(",") if e.strip()}

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def base_dir(self) -> Path:
        return Path(__file__).resolve().parents[2]

    @property
    def storage_path(self) -> Path:
        p = (self.base_dir / self.STORAGE_DIR).resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def uploads_path(self) -> Path:
        p = self.storage_path / "uploads"
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def exports_path(self) -> Path:
        p = self.storage_path / "exports"
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def db_path(self) -> Path:
        p = (self.base_dir / self.SQLITE_DB_PATH).resolve()
        p.parent.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def chroma_path(self) -> Path:
        p = (self.base_dir / self.CHROMA_PERSIST_DIR).resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def allowed_origins_list(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]
        if "https://abkarinou.vercel.app" not in origins:
            origins.append("https://abkarinou.vercel.app")
        return origins

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024


settings = Settings()
