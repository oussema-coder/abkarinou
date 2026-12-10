from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_user_id
from app.core.config import settings
from app.database.db import get_db
from app.models.models import User
from app.services.auth_service import create_access_token, verify_google_credential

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
def google_login(payload: GoogleLoginRequest, db: Session = Depends(get_db)):
    try:
        info = verify_google_credential(payload.credential)
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Google authentication failed: {exc}")

    user = db.query(User).filter(User.id == info["id"]).first()
    if not user:
        user = User(
            id=info["id"],
            email=info["email"],
            name=info["name"],
            picture=info["picture"],
        )
        db.add(user)
    else:
        user.email = info["email"]
        user.name = info["name"]
        user.picture = info["picture"]
        user.last_login_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(user)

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
        },
    }


@router.get("/me")
def get_me(user_id: str = Depends(get_user_id), db: Session = Depends(get_db)):
    if user_id == "default_teacher":
        return {
            "id": "default_teacher",
            "email": "local@ab9arino.app",
            "name": "المعلم (وضع محلي)",
            "picture": "",
            "google_auth_enabled": False,
        }
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "picture": user.picture or "",
        "google_auth_enabled": True,
    }
