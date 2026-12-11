from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_user_id
from app.core.config import settings
from app.database.db import get_db
from app.models.models import User
from app.services.auth_service import create_access_token, verify_google_credential
from app.services.security_service import (
    check_rate_limit,
    extract_client_ip,
    is_ip_blocked,
    record_user_ip,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


class GoogleLoginRequest(BaseModel):
    credential: str


@router.get("/config")
def get_auth_config():
    return {
        "google_auth_enabled": bool(settings.GOOGLE_CLIENT_ID.strip()),
        "google_client_id": settings.GOOGLE_CLIENT_ID.strip(),
    }


@router.post("/google")
def google_login(payload: GoogleLoginRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = extract_client_ip(request)
    check_rate_limit(f"auth:{client_ip or 'unknown'}", max_requests=20, window_seconds=60)
    if client_ip and is_ip_blocked(db, client_ip):
        raise HTTPException(status_code=403, detail="تم حظر عنوان IP الخاص بك من قبل الإدارة.")

    try:
        info = verify_google_credential(payload.credential)
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Google authentication failed: {exc}")

    is_env_admin = info["email"].lower() in settings.admin_emails_set

    user = db.query(User).filter(User.id == info["id"]).first()
    if not user:
        user = User(
            id=info["id"],
            email=info["email"],
            name=info["name"],
            picture=info["picture"],
            is_admin=is_env_admin,
            signup_ip=client_ip or None,
            last_ip=client_ip or None,
        )
        db.add(user)
    else:
        user.email = info["email"]
        user.name = info["name"]
        user.picture = info["picture"]
        if is_env_admin:
            user.is_admin = True
        user.last_login_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(user)

    record_user_ip(db, user, client_ip, request.headers.get("user-agent", ""))

    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account has been suspended by the administrator.")

    token = create_access_token(
        user_id=user.id,
        email=user.email,
        name=user.name,
        picture=user.picture or "",
    )
    return {
        "access_token": token,
        "user": {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "picture": user.picture,
            "is_admin": user.is_admin,
            "plan": user.plan,
        },
    }


@router.get("/me")
def get_me(request: Request, user_id: str = Depends(get_user_id), db: Session = Depends(get_db)):
    if user_id == "default_teacher":
        return {
            "id": "default_teacher",
            "email": "local@ab9arino.app",
            "name": "المعلم (وضع محلي)",
            "picture": "",
            "is_admin": True,
            "plan": "premium",
            "google_auth_enabled": False,
        }
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account has been suspended by the administrator.")
    client_ip = extract_client_ip(request)
    if client_ip and user.last_ip != client_ip:
        record_user_ip(db, user, client_ip, request.headers.get("user-agent", ""))
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "picture": user.picture or "",
        "is_admin": user.is_admin,
        "plan": user.plan,
        "google_auth_enabled": True,
    }
