import json
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.api.deps import get_user_id
from app.database.db import get_db
from app.models.models import CodeRedemption, Document, PromoCode, User
from app.services.security_service import check_rate_limit, extract_client_ip, log_security_event
from app.services.usage_service import get_effective_plan, get_or_create_site_config

router = APIRouter(prefix="/api/billing", tags=["billing"])


class RedeemRequest(BaseModel):
    code: str = Field(..., min_length=10, max_length=10)


@router.get("/public-config")
def get_public_config(db: Session = Depends(get_db)):
    cfg = get_or_create_site_config(db)
    return {
        "free_daily_ai_limit": cfg.free_daily_ai_limit,
        "premium_daily_ai_limit": cfg.premium_daily_ai_limit,
        "free_daily_voice_minutes": cfg.free_daily_voice_minutes,
        "premium_daily_voice_minutes": cfg.premium_daily_voice_minutes,
        "free_max_files": cfg.free_max_files,
        "premium_max_files": cfg.premium_max_files,
        "free_max_upload_mb": cfg.free_max_upload_mb,
        "premium_max_upload_mb": cfg.premium_max_upload_mb,
        "premium_price_label": cfg.premium_price_label,
        "whatsapp_numbers": json.loads(cfg.whatsapp_numbers_json or "[]"),
    }


@router.get("/status")
def get_my_billing_status(
    user_id: str = Depends(get_user_id),
    db: Session = Depends(get_db),
):
    cfg = get_or_create_site_config(db)
    if user_id == "default_teacher":
        return {
            "plan": "premium",
            "is_admin": True,
            "ai_requests_today": 0,
            "daily_ai_limit": cfg.premium_daily_ai_limit,
            "credits_used_today": 0.0,
            "daily_credit_limit": cfg.premium_daily_ai_limit,
            "voice_seconds_today": 0,
            "daily_voice_minutes": cfg.premium_daily_voice_minutes,
            "tokens_today": 0,
            "tokens_total": 0,
            "files_count": db.query(Document).filter(Document.user_id == user_id).count(),
            "max_files": cfg.premium_max_files,
            "max_upload_mb": cfg.premium_max_upload_mb,
            "premium_expires_at": None,
        }

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    plan = get_effective_plan(user, db)
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    is_today = user.last_usage_date == today_str
    used_today = user.ai_requests_today if is_today else 0
    credits_today = round(user.credits_used_today, 2) if is_today else 0.0
    tokens_today = user.tokens_today if is_today else 0
    voice_sec_today = int(user.voice_seconds_today or 0) if is_today else 0

    return {
        "plan": plan,
        "is_admin": user.is_admin,
        "ai_requests_today": used_today,
        "daily_ai_limit": cfg.premium_daily_ai_limit if plan == "premium" else cfg.free_daily_ai_limit,
        "credits_used_today": credits_today,
        "daily_credit_limit": cfg.premium_daily_ai_limit if plan == "premium" else cfg.free_daily_ai_limit,
        "voice_seconds_today": voice_sec_today,
        "daily_voice_minutes": cfg.premium_daily_voice_minutes if plan == "premium" else cfg.free_daily_voice_minutes,
        "tokens_today": tokens_today,
        "tokens_total": user.tokens_total,
        "files_count": db.query(Document).filter(Document.user_id == user_id).count(),
        "max_files": cfg.premium_max_files if plan == "premium" else cfg.free_max_files,
        "max_upload_mb": cfg.premium_max_upload_mb if plan == "premium" else cfg.free_max_upload_mb,
        "premium_expires_at": user.premium_expires_at,
    }


@router.post("/redeem")
def redeem_promo_code(
    payload: RedeemRequest,
    request: Request,
    user_id: str = Depends(get_user_id),
    db: Session = Depends(get_db),
):
    if user_id == "default_teacher":
        raise HTTPException(status_code=400, detail="Sign in with Gmail to redeem activation codes.")

    client_ip = extract_client_ip(request)
    try:
        check_rate_limit(
            f"redeem:{user_id}:{client_ip}",
            max_requests=5,
            window_seconds=300,
            detail="محاولات كثيرة جداً لإدخال الكود. يرجى الانتظار 5 دقائق.",
        )
    except HTTPException:
        log_security_event(
            db,
            event_type="promo_bruteforce",
            severity="medium",
            user_id=user_id,
            ip_address=client_ip,
            details={"reason": "Too many promo code redemption attempts"},
        )
        raise

    code_str = payload.code.strip().upper()
    promo = db.query(PromoCode).filter(PromoCode.code == code_str).first()
    if not promo or not promo.is_active:
        raise HTTPException(status_code=404, detail="كود التفعيل غير صالح أو غير مفعّل.")

    if promo.uses_count >= promo.max_uses:
        raise HTTPException(status_code=400, detail="تم استنفاد العدد الأقصى لاستخدامات هذا الكود.")

    already = (
        db.query(CodeRedemption)
        .filter(CodeRedemption.code == code_str, CodeRedemption.user_id == user_id)
        .first()
    )
    if already:
        raise HTTPException(status_code=400, detail="لقد قمت بتفعيل هذا الكود مسبقاً.")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    now = datetime.now(timezone.utc)
    base_time = now
    if user.plan == "premium" and user.premium_expires_at:
        exp = user.premium_expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp > now:
            base_time = exp

    user.plan = "premium"
    user.premium_expires_at = base_time + timedelta(days=promo.duration_days)
    promo.uses_count += 1
    db.add(CodeRedemption(code=code_str, user_id=user_id))
    db.commit()
    db.refresh(user)

    return {
        "redeemed": True,
        "offer_label": promo.offer_label,
        "duration_days": promo.duration_days,
        "plan": user.plan,
        "premium_expires_at": user.premium_expires_at,
    }
