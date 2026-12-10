from fastapi import Header, HTTPException, Query
from app.core.config import settings
from app.services.auth_service import verify_access_token


def get_user_id(
    authorization: str | None = Header(default=None),
    token: str | None = Query(default=None),
    x_teacher_id: str | None = Header(default=None),
) -> str:
    raw_token: str | None = None
    if authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization.split(" ", 1)[1].strip()
    elif token and token.strip():
        raw_token = token.strip()

    if raw_token:
        try:
            payload = verify_access_token(raw_token)
            return str(payload["sub"])
        except ValueError as exc:
            raise HTTPException(status_code=401, detail=str(exc))

    # If Google Auth is configured, enforce authentication
    if settings.GOOGLE_CLIENT_ID.strip():
        raise HTTPException(status_code=401, detail="Authentication required. Please sign in with Google.")

    # Local fallback before GOOGLE_CLIENT_ID is configured
    if x_teacher_id and x_teacher_id.strip():
        return x_teacher_id.strip()[:64]
    return "default_teacher"
