import json
import secrets
import string
import threading
from datetime import datetime, timezone
from typing import Dict, Optional, Tuple
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models.models import Document, SiteConfig, User

CODE_ALPHABET = string.ascii_uppercase + string.digits
_usage_lock = threading.Lock()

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
        user.reserved_credits = 0.0
        user.voice_seconds_today = 0
        user.last_usage_date = today_str


def check_voice_budget(db: Session, user_id: str) -> Tuple[int, int]:
    """
    Returns (remaining_seconds, daily_limit_seconds).
    Raises 403 if suspended, 429 if daily voice minute limit is exhausted.
    """
    cfg = get_or_create_site_config(db)
    if user_id == "default_teacher":
        limit_sec = int(cfg.premium_daily_voice_minutes) * 60
        return limit_sec, limit_sec

    with _usage_lock:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            limit_sec = int(cfg.free_daily_voice_minutes) * 60
            return limit_sec, limit_sec

        db.refresh(user)
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Your account is suspended. Contact the administrator.")

        plan = get_effective_plan(user, db)
        daily_min = int(cfg.premium_daily_voice_minutes if plan == "premium" else cfg.free_daily_voice_minutes)
        limit_sec = max(0, daily_min * 60)
        _reset_daily_if_needed(user)
        db.commit()

        used_sec = int(user.voice_seconds_today or 0)
        remaining = max(0, limit_sec - used_sec)
        if remaining <= 0:
            raise HTTPException(
                status_code=429,
                detail=f"استنفدت رصيدك اليومي للدردشة الصوتية المباشرة ({daily_min} دقيقة). قم بالترقية أو تواصل عبر واتساب.",
            )
        return remaining, limit_sec


def record_voice_usage(db: Session, user_id: str, seconds: int) -> None:
    if user_id == "default_teacher" or seconds <= 0:
        return
    with _usage_lock:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return
        db.refresh(user)
        _reset_daily_if_needed(user)
        user.voice_seconds_today = int(user.voice_seconds_today or 0) + int(seconds)
        user.voice_seconds_total = int(user.voice_seconds_total or 0) + int(seconds)
        db.commit()


def estimate_minimum_credits(model_name: Optional[str], estimated_chars: int = 0) -> float:
    # Rough ~3.5 chars per token + minimum output floor to prevent concurrent bypass
    est_tokens = max(250, int(max(0, estimated_chars) / 3.5))
    return calculate_credits(model_name, est_tokens, 200)


def reserve_ai_budget(
    db: Session,
    user_id: str,
    model_name: Optional[str] = None,
    estimated_chars: int = 0,
) -> float:
    """
    Atomically checks daily credit budget and places a temporary reservation
    so concurrent requests cannot race past the user's quota.
    Returns the reserved credit amount.
    """
    if user_id == "default_teacher":
        return 0.0

    reserve_amt = estimate_minimum_credits(model_name, estimated_chars)

    with _usage_lock:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return 0.0

        db.refresh(user)
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Your account is suspended. Contact the administrator.")

        cfg = get_or_create_site_config(db)
        plan = get_effective_plan(user, db)
        daily_credit_limit = float(cfg.premium_daily_ai_limit if plan == "premium" else cfg.free_daily_ai_limit)

        _reset_daily_if_needed(user)

        effective_used = float(user.credits_used_today or 0.0) + max(0.0, float(user.reserved_credits or 0.0))
        if effective_used >= daily_credit_limit:
            db.commit()
            raise HTTPException(
                status_code=429,
                detail=f"استنفدت رصيدك اليومي للذكاء الاصطناعي ({round(effective_used, 1)} / {int(daily_credit_limit)} نقطة). قم بالترقية أو تواصل عبر واتساب.",
            )

        user.reserved_credits = round(max(0.0, float(user.reserved_credits or 0.0)) + reserve_amt, 2)
        db.commit()
        return reserve_amt


def release_ai_reservation(db: Session, user_id: str, reserved_amount: float) -> None:
    if user_id == "default_teacher" or reserved_amount <= 0:
        return
    with _usage_lock:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return
        db.refresh(user)
        user.reserved_credits = round(max(0.0, float(user.reserved_credits or 0.0) - reserved_amount), 2)
        db.commit()


def check_ai_budget(db: Session, user_id: str) -> None:
    if user_id == "default_teacher":
        return

    with _usage_lock:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return

        db.refresh(user)
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Your account is suspended. Contact the administrator.")

        cfg = get_or_create_site_config(db)
        plan = get_effective_plan(user, db)
        daily_credit_limit = float(cfg.premium_daily_ai_limit if plan == "premium" else cfg.free_daily_ai_limit)

        _reset_daily_if_needed(user)
        db.commit()

        effective_used = float(user.credits_used_today or 0.0) + max(0.0, float(user.reserved_credits or 0.0))
        if effective_used >= daily_credit_limit:
            raise HTTPException(
                status_code=429,
                detail=f"استنفدت رصيدك اليومي للذكاء الاصطناعي ({round(effective_used, 1)} / {int(daily_credit_limit)} نقطة). قم بالترقية أو تواصل عبر واتساب.",
            )


def record_ai_usage(
    db: Session,
    user_id: str,
    model_name: Optional[str],
    prompt_tokens: int,
    completion_tokens: int,
    reserved_amount: float = 0.0,
) -> float:
    credits = calculate_credits(model_name, prompt_tokens, completion_tokens)
    if user_id == "default_teacher":
        return credits

    with _usage_lock:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return credits

        db.refresh(user)
        _reset_daily_if_needed(user)
        if reserved_amount > 0:
            user.reserved_credits = round(max(0.0, float(user.reserved_credits or 0.0) - reserved_amount), 2)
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
