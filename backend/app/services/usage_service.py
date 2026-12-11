import json
import secrets
import string
from datetime import datetime, timezone
from typing import Dict, Optional, Tuple
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models.models import Document, SiteConfig, User

CODE_ALPHABET = string.ascii_uppercase + string.digits

# Per-1M token USD pricing by Gemini model family (1 Credit = $0.0001)
MODEL_PRICING_PER_1M: Dict[str, Tuple[float, float]] = {
    "lite": (0.075, 0.30),   # flash-lite tier
    "flash": (0.15, 0.60),    # standard flash tier
    "pro": (1.25, 5.00),      # pro tier
}


def get_model_rates(model_name: Optional[str]) -> Tuple[float, float]:
    m = (model_name or settings.GEMINI_MODEL or "").lower()
    if "lite" in m:
        return MODEL_PRICING_PER_1M["lite"]
    if "pro" in m:
        return MODEL_PRICING_PER_1M["pro"]
    return MODEL_PRICING_PER_1M["flash"]


def calculate_credits(
    model_name: Optional[str],
    prompt_tokens: int,
    completion_tokens: int,
) -> float:
    in_rate, out_rate = get_model_rates(model_name)
    cost_usd = (max(0, prompt_tokens) / 1_000_000.0) * in_rate + (
        max(0, completion_tokens) / 1_000_000.0
    ) * out_rate
    # 1 Credit = $0.0001 -> minimum 0.1 credit per AI call
    credits = round(max(0.1, cost_usd * 10000.0), 2)
    return credits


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


def _reset_daily_if_needed(user: User) -> None:
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if user.last_usage_date != today_str:
        user.ai_requests_today = 0
        user.tokens_today = 0
        user.credits_used_today = 0.0
        user.last_usage_date = today_str


def check_ai_budget(db: Session, user_id: str) -> None:
    if user_id == "default_teacher":
        return

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Your account is suspended. Contact the administrator.")

    cfg = get_or_create_site_config(db)
    plan = get_effective_plan(user, db)
    daily_credit_limit = float(cfg.premium_daily_ai_limit if plan == "premium" else cfg.free_daily_ai_limit)

    _reset_daily_if_needed(user)
    db.commit()

    if user.credits_used_today >= daily_credit_limit:
        raise HTTPException(
            status_code=429,
            detail=f"استنفدت رصيدك اليومي للذكاء الاصطناعي ({round(user.credits_used_today, 1)} / {int(daily_credit_limit)} نقطة). قم بالترقية أو تواصل عبر واتساب.",
        )


def record_ai_usage(
    db: Session,
    user_id: str,
    model_name: Optional[str],
    prompt_tokens: int,
    completion_tokens: int,
) -> float:
    credits = calculate_credits(model_name, prompt_tokens, completion_tokens)
    if user_id == "default_teacher":
        return credits

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return credits

    _reset_daily_if_needed(user)
    total_tok = max(0, prompt_tokens) + max(0, completion_tokens)
    user.ai_requests_today += 1
    user.ai_requests_total += 1
    user.tokens_today += total_tok
    user.tokens_total += total_tok
    user.credits_used_today = round(user.credits_used_today + credits, 2)
    user.credits_used_total = round(user.credits_used_total + credits, 2)
    db.commit()
    return credits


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
