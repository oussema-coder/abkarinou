import ipaddress
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.api.deps import get_user_id
from app.core.config import settings
from app.database.db import get_db
from app.models.models import (
    BlockedIp,
    Document,
    GeneratedDocument,
    PromoCode,
    SecurityEvent,
    SiteConfig,
    User,
    UserIpLog,
)
from app.services.embedding_service import embedding_service
from app.services.usage_service import generate_10_char_code, get_or_create_site_config

router = APIRouter(prefix="/api/admin", tags=["admin"])


def require_admin(
    user_id: str = Depends(get_user_id),
    db: Session = Depends(get_db),
) -> User:
    if user_id == "default_teacher" and not settings.GOOGLE_CLIENT_ID.strip():
        # Local dev mode before OAuth
        return User(id="default_teacher", email="local@ab9arino.app", name="Local Admin", is_admin=True)
    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin privileges required.")
    return user


class AdminUserUpdate(BaseModel):
    name: Optional[str] = None
    plan: Optional[str] = Field(default=None, pattern="^(free|premium)$")
    premium_days: Optional[int] = Field(default=None, ge=0, le=3650)
    is_active: Optional[bool] = None
    is_admin: Optional[bool] = None
    reset_daily_usage: Optional[bool] = None


class WhatsAppEntry(BaseModel):
    label: str
    number: str


class SiteConfigUpdate(BaseModel):
    free_daily_ai_limit: Optional[int] = Field(default=None, ge=1, le=10000)
    premium_daily_ai_limit: Optional[int] = Field(default=None, ge=1, le=100000)
    free_daily_voice_minutes: Optional[int] = Field(default=None, ge=0, le=1440)
    premium_daily_voice_minutes: Optional[int] = Field(default=None, ge=0, le=1440)
    free_max_files: Optional[int] = Field(default=None, ge=1, le=1000)
    premium_max_files: Optional[int] = Field(default=None, ge=1, le=10000)
    free_max_upload_mb: Optional[int] = Field(default=None, ge=1, le=100)
    premium_max_upload_mb: Optional[int] = Field(default=None, ge=1, le=200)
    premium_price_label: Optional[str] = None
    whatsapp_numbers: Optional[List[WhatsAppEntry]] = None


class PromoCodeCreate(BaseModel):
    offer_label: str = Field(default="اشتراك مميز", min_length=1, max_length=200)
    duration_days: int = Field(default=30, ge=1, le=3650)
    max_uses: int = Field(default=1, ge=1, le=10000)


class PromoCodeUpdate(BaseModel):
    is_active: Optional[bool] = None
    max_uses: Optional[int] = Field(default=None, ge=1, le=10000)
    offer_label: Optional[str] = None


@router.get("/stats")
def get_admin_stats(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_users = db.query(User).count()
    premium_users = db.query(User).filter(User.plan == "premium").count()
    total_docs = db.query(Document).count()
    total_gen = db.query(GeneratedDocument).count()
    total_bytes = db.query(func.coalesce(func.sum(Document.file_size), 0)).scalar() or 0
    total_ai_calls = db.query(func.coalesce(func.sum(User.ai_requests_total), 0)).scalar() or 0
    return {
        "total_users": total_users,
        "premium_users": premium_users,
        "total_documents": total_docs,
        "total_generated": total_gen,
        "total_storage_bytes": int(total_bytes),
        "total_ai_requests": int(total_ai_calls),
    }


@router.get("/users")
def list_all_users(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    doc_counts = dict(
        db.query(Document.user_id, func.count(Document.id)).group_by(Document.user_id).all()
    )
    storage_sums = dict(
        db.query(Document.user_id, func.coalesce(func.sum(Document.file_size), 0))
        .group_by(Document.user_id)
        .all()
    )
    return [
        {
            "id": u.id,
            "email": u.email,
            "name": u.name,
            "picture": u.picture,
            "plan": u.plan,
            "premium_expires_at": u.premium_expires_at,
            "is_active": u.is_active,
            "is_admin": u.is_admin,
            "ai_requests_today": u.ai_requests_today,
            "ai_requests_total": u.ai_requests_total,
            "tokens_today": u.tokens_today,
            "tokens_total": u.tokens_total,
            "credits_used_today": round(u.credits_used_today, 2),
            "credits_used_total": round(u.credits_used_total, 2),
            "voice_seconds_today": int(u.voice_seconds_today or 0),
            "voice_seconds_total": int(u.voice_seconds_total or 0),
            "doc_count": int(doc_counts.get(u.id, 0)),
            "storage_bytes": int(storage_sums.get(u.id, 0)),
            "signup_ip": u.signup_ip,
            "last_ip": u.last_ip,
            "created_at": u.created_at,
            "last_login_at": u.last_login_at,
        }
        for u in users
    ]


@router.patch("/users/{target_id}")
def update_user_admin(
    target_id: str,
    payload: AdminUserUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.id == target_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.name is not None:
        u.name = payload.name.strip()
    if payload.plan is not None:
        u.plan = payload.plan
        if payload.plan == "free":
            u.premium_expires_at = None
    if payload.premium_days is not None and payload.premium_days > 0:
        u.plan = "premium"
        u.premium_expires_at = datetime.now(timezone.utc) + timedelta(days=payload.premium_days)
    if payload.is_active is not None:
        u.is_active = payload.is_active
    if payload.is_admin is not None:
        u.is_admin = payload.is_admin
    if payload.reset_daily_usage:
        u.ai_requests_today = 0
        u.tokens_today = 0
        u.credits_used_today = 0.0
        u.voice_seconds_today = 0

    db.commit()
    db.refresh(u)
    return {"updated": True, "id": u.id, "plan": u.plan, "is_active": u.is_active, "is_admin": u.is_admin}


@router.delete("/users/{target_id}")
def delete_user_admin(
    target_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if target_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own admin account.")
    u = db.query(User).filter(User.id == target_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")

    docs = db.query(Document).filter(Document.user_id == target_id).all()
    for d in docs:
        embedding_service.delete_document_chunks(d.id)
        p = Path(d.file_path)
        if p.exists():
            try:
                p.unlink()
            except OSError:
                pass
        db.delete(d)

    db.delete(u)
    db.commit()
    return {"deleted": True, "id": target_id}


@router.get("/documents")
def list_all_documents_admin(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    docs = db.query(Document).order_by(Document.created_at.desc()).all()
    users_map = {u.id: u.email for u in db.query(User).all()}
    return [
        {
            "id": d.id,
            "user_id": d.user_id,
            "owner_email": users_map.get(d.user_id, d.user_id),
            "title": d.title,
            "filename": d.filename,
            "file_type": d.file_type,
            "file_size": d.file_size,
            "status": d.status,
            "chunk_count": d.chunk_count,
            "page_count": d.page_count,
            "created_at": d.created_at,
        }
        for d in docs
    ]


@router.delete("/documents/{doc_id}")
def delete_any_document_admin(
    doc_id: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    embedding_service.delete_document_chunks(doc.id)
    p = Path(doc.file_path)
    if p.exists():
        try:
            p.unlink()
        except OSError:
            pass
    db.delete(doc)
    db.commit()
    return {"deleted": True, "id": doc_id}


@router.get("/config")
def get_admin_config(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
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


@router.patch("/config")
def update_admin_config(
    payload: SiteConfigUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cfg = get_or_create_site_config(db)
    for field in (
        "free_daily_ai_limit",
        "premium_daily_ai_limit",
        "free_daily_voice_minutes",
        "premium_daily_voice_minutes",
        "free_max_files",
        "premium_max_files",
        "free_max_upload_mb",
        "premium_max_upload_mb",
        "premium_price_label",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(cfg, field, val)
    if payload.whatsapp_numbers is not None:
        cfg.whatsapp_numbers_json = json.dumps(
            [w.model_dump() for w in payload.whatsapp_numbers], ensure_ascii=False
        )
    db.commit()
    db.refresh(cfg)
    return get_admin_config(_admin, db)


@router.get("/codes")
def list_promo_codes(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    codes = db.query(PromoCode).order_by(PromoCode.created_at.desc()).all()
    return [
        {
            "code": c.code,
            "offer_label": c.offer_label,
            "duration_days": c.duration_days,
            "max_uses": c.max_uses,
            "uses_count": c.uses_count,
            "is_active": c.is_active,
            "created_at": c.created_at,
        }
        for c in codes
    ]


@router.post("/codes")
def create_promo_code(
    payload: PromoCodeCreate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    code = generate_10_char_code()
    while db.query(PromoCode).filter(PromoCode.code == code).first():
        code = generate_10_char_code()

    promo = PromoCode(
        code=code,
        offer_label=payload.offer_label.strip(),
        duration_days=payload.duration_days,
        max_uses=payload.max_uses,
    )
    db.add(promo)
    db.commit()
    db.refresh(promo)
    return {
        "code": promo.code,
        "offer_label": promo.offer_label,
        "duration_days": promo.duration_days,
        "max_uses": promo.max_uses,
        "uses_count": promo.uses_count,
        "is_active": promo.is_active,
        "created_at": promo.created_at,
    }


@router.patch("/codes/{code}")
def update_promo_code(
    code: str,
    payload: PromoCodeUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    promo = db.query(PromoCode).filter(PromoCode.code == code.upper()).first()
    if not promo:
        raise HTTPException(status_code=404, detail="Code not found")
    if payload.is_active is not None:
        promo.is_active = payload.is_active
    if payload.max_uses is not None:
        promo.max_uses = payload.max_uses
    if payload.offer_label is not None:
        promo.offer_label = payload.offer_label.strip()
    db.commit()
    return {"updated": True, "code": promo.code}


@router.delete("/codes/{code}")
def delete_promo_code(
    code: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    promo = db.query(PromoCode).filter(PromoCode.code == code.upper()).first()
    if not promo:
        raise HTTPException(status_code=404, detail="Code not found")
    db.delete(promo)
    db.commit()
    return {"deleted": True, "code": promo.code}


class BlockIpRequest(BaseModel):
    ip_address: str = Field(..., min_length=3, max_length=64)
    reason: str = Field(default="تعدد الحسابات من نفس عنوان IP أو نشاط مشبوه", max_length=300)
    suspend_accounts: bool = False


@router.get("/security/overview")
def get_security_overview(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    blocked_rows = db.query(BlockedIp).order_by(BlockedIp.blocked_at.desc()).all()
    blocked_set = {b.ip_address for b in blocked_rows}

    # Find all IPs with >= 2 distinct user accounts
    ip_groups = (
        db.query(
            UserIpLog.ip_address,
            func.count(func.distinct(UserIpLog.user_id)).label("account_count"),
            func.sum(UserIpLog.hit_count).label("total_hits"),
            func.max(UserIpLog.last_seen_at).label("last_seen_at"),
        )
        .group_by(UserIpLog.ip_address)
        .having(func.count(func.distinct(UserIpLog.user_id)) >= 2)
        .order_by(func.count(func.distinct(UserIpLog.user_id)).desc(), func.max(UserIpLog.last_seen_at).desc())
        .all()
    )

    multi_account_ips = []
    for row in ip_groups:
        logs = (
            db.query(UserIpLog, User)
            .join(User, User.id == UserIpLog.user_id)
            .filter(UserIpLog.ip_address == row.ip_address)
            .order_by(UserIpLog.last_seen_at.desc())
            .all()
        )
        accounts = [
            {
                "user_id": u.id,
                "email": u.email,
                "name": u.name,
                "plan": u.plan,
                "is_active": u.is_active,
                "is_admin": u.is_admin,
                "hit_count": log.hit_count,
                "last_seen_at": log.last_seen_at,
            }
            for log, u in logs
        ]
        multi_account_ips.append(
            {
                "ip_address": row.ip_address,
                "account_count": int(row.account_count),
                "total_hits": int(row.total_hits or 0),
                "last_seen_at": row.last_seen_at,
                "is_blocked": row.ip_address in blocked_set,
                "accounts": accounts,
            }
        )

    events = db.query(SecurityEvent).order_by(SecurityEvent.created_at.desc()).limit(100).all()
    user_map = {
        u.id: u.email
        for u in db.query(User.id, User.email).all()
    }

    return {
        "multi_account_ips": multi_account_ips,
        "blocked_ips": [
            {
                "ip_address": b.ip_address,
                "reason": b.reason,
                "blocked_by": b.blocked_by,
                "blocked_at": b.blocked_at,
            }
            for b in blocked_rows
        ],
        "security_events": [
            {
                "id": ev.id,
                "event_type": ev.event_type,
                "severity": ev.severity,
                "user_id": ev.user_id,
                "user_email": user_map.get(ev.user_id) if ev.user_id else None,
                "ip_address": ev.ip_address,
                "details": json.loads(ev.details_json or "{}"),
                "resolved": ev.resolved,
                "created_at": ev.created_at,
            }
            for ev in events
        ],
    }


@router.post("/security/block-ip")
def block_ip_address(
    payload: BlockIpRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        normalized_ip = str(ipaddress.ip_address(payload.ip_address.strip()))
    except ValueError:
        raise HTTPException(status_code=400, detail="عنوان IP غير صالح.")

    existing = db.query(BlockedIp).filter(BlockedIp.ip_address == normalized_ip).first()
    if existing:
        existing.reason = payload.reason.strip() or existing.reason
        existing.blocked_by = admin.email
        existing.blocked_at = datetime.now(timezone.utc)
    else:
        db.add(
            BlockedIp(
                ip_address=normalized_ip,
                reason=payload.reason.strip() or "Blocked by administrator",
                blocked_by=admin.email,
            )
        )

    suspended_count = 0
    if payload.suspend_accounts:
        logs = db.query(UserIpLog).filter(UserIpLog.ip_address == normalized_ip).all()
        uid_set = {l.user_id for l in logs}
        for uid in uid_set:
            u = db.query(User).filter(User.id == uid).first()
            if u and not u.is_admin and u.is_active:
                u.is_active = False
                suspended_count += 1

    db.commit()
    return {
        "blocked": True,
        "ip_address": normalized_ip,
        "suspended_accounts": suspended_count,
    }


@router.delete("/security/block-ip/{ip_address:path}")
def unblock_ip_address(
    ip_address: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(BlockedIp).filter(BlockedIp.ip_address == ip_address.strip()).first()
    if not row:
        raise HTTPException(status_code=404, detail="IP address is not in blocklist")
    db.delete(row)
    db.commit()
    return {"unblocked": True, "ip_address": ip_address.strip()}


@router.post("/security/events/{event_id}/resolve")
def resolve_security_event(
    event_id: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ev = db.query(SecurityEvent).filter(SecurityEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Security event not found")
    ev.resolved = True
    db.commit()
    return {"resolved": True, "id": event_id}
