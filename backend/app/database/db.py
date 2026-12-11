from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.core.config import settings

DATABASE_URL = f"sqlite:///{settings.db_path.as_posix()}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    echo=False,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    from sqlalchemy import text
    from app.models import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    # Safe column migrations for existing SQLite databases
    with engine.connect() as conn:
        cols = {row[1] for row in conn.execute(text("PRAGMA table_info(users)"))}
        alter_stmts = {
            "plan": "ALTER TABLE users ADD COLUMN plan VARCHAR(20) NOT NULL DEFAULT 'free'",
            "premium_expires_at": "ALTER TABLE users ADD COLUMN premium_expires_at DATETIME",
            "is_active": "ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1",
            "is_admin": "ALTER TABLE users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT 0",
            "ai_requests_today": "ALTER TABLE users ADD COLUMN ai_requests_today INTEGER NOT NULL DEFAULT 0",
            "ai_requests_total": "ALTER TABLE users ADD COLUMN ai_requests_total INTEGER NOT NULL DEFAULT 0",
            "tokens_today": "ALTER TABLE users ADD COLUMN tokens_today INTEGER NOT NULL DEFAULT 0",
            "tokens_total": "ALTER TABLE users ADD COLUMN tokens_total INTEGER NOT NULL DEFAULT 0",
            "credits_used_today": "ALTER TABLE users ADD COLUMN credits_used_today FLOAT NOT NULL DEFAULT 0.0",
            "credits_used_total": "ALTER TABLE users ADD COLUMN credits_used_total FLOAT NOT NULL DEFAULT 0.0",
            "reserved_credits": "ALTER TABLE users ADD COLUMN reserved_credits FLOAT NOT NULL DEFAULT 0.0",
            "voice_seconds_today": "ALTER TABLE users ADD COLUMN voice_seconds_today INTEGER NOT NULL DEFAULT 0",
            "voice_seconds_total": "ALTER TABLE users ADD COLUMN voice_seconds_total INTEGER NOT NULL DEFAULT 0",
            "last_usage_date": "ALTER TABLE users ADD COLUMN last_usage_date VARCHAR(20)",
            "signup_ip": "ALTER TABLE users ADD COLUMN signup_ip VARCHAR(64)",
            "last_ip": "ALTER TABLE users ADD COLUMN last_ip VARCHAR(64)",
        }
        for col, stmt in alter_stmts.items():
            if col not in cols:
                conn.execute(text(stmt))

        cfg_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(site_config)"))}
        cfg_alter = {
            "free_daily_voice_minutes": "ALTER TABLE site_config ADD COLUMN free_daily_voice_minutes INTEGER NOT NULL DEFAULT 5",
            "premium_daily_voice_minutes": "ALTER TABLE site_config ADD COLUMN premium_daily_voice_minutes INTEGER NOT NULL DEFAULT 60",
        }
        for col, stmt in cfg_alter.items():
            if col not in cfg_cols:
                conn.execute(text(stmt))
        conn.commit()
