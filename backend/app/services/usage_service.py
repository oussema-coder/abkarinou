import json
import secrets
import string
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models.models import Document, SiteConfig, User

CODE_ALPHABET = string.ascii_uppercase + string.digits


def generate_10_char_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(10))


def get_or_create_site_config(db: Session) -> SiteConfig:
    cfg = db.query(SiteConfig).filter(SiteConfig.id == "global").first()
    if not cfg:
        cfg = SiteConfig(
            id="global",
            whatsapp_numbers_json=json.dumps([], ensure_ascii=False),
        )
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


def get_effective_plan(user: User, db: Session) -> str:
    if user.plan == "premium" and user.premium_expires_at:
        exp = user.premium_expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            user.plan = "free"
            user.premium_expires_at = None
            db.commit()
    return user.plan


def check_and_increment_ai_usage(db: Session, user_id: str) -> None:
    if user_id == "default_teacher":
        return

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Your account is suspended. Contact the administrator.")

    cfg = get_or_create_site_config(db)
    plan = get_effective_plan(user, db)
    daily_limit = cfg.premium_daily_ai_limit if plan == "premium" else cfg.free_daily_ai_limit

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if user.last_usage_date != today_str:
        user.ai_requests_today = 0
        user.last_usage_date = today_str

    if user.ai_requests_today >= daily_limit:
        raise HTTPException(
            status_code=429,
            detail=f"وصلت إلى الحد اليومي لاستخدام الذكاء الاصطناعي ({daily_limit} طلبات). قم بترقية حسابك أو تواصل عبر واتساب.",
        )

    user.ai_requests_today += 1
    user.ai_requests_total += 1
    db.commit()


def check_upload_limits(db: Session, user_id: str, file_size_bytes: int) -> None:
    if user_id == "default_teacher":
        return

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Your account is suspended. Contact the administrator.")

    cfg = get_or_create_site_config(db)
    plan = get_effective_plan(user, db)
    max_files = cfg.premium_max_files if plan == "premium" else cfg.free_max_files
    max_mb = cfg.premium_max_upload_mb if plan == "premium" else cfg.free_max_upload_mb

    if file_size_bytes > max_mb * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail=f"حجم الملف يتجاوز الحد المسموح به ({max_mb} MB) لخطتك الحالية ({plan}).",
        )

    current_count = db.query(Document).filter(Document.user_id == user_id).count()
    if current_count >= max_files:
        raise HTTPException(
            status_code=403,
            detail=f"بلغت الحد الأقصى لعدد الملفات ({max_files} ملفات) في خطتك الحالية ({plan}).",
        )
