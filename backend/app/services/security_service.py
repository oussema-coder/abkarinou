import ipaddress
import json
import logging
import re
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Any, Deque, Dict, Optional, Tuple

from fastapi import HTTPException, Request
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.models import BlockedIp, SecurityEvent, User, UserIpLog

logger = logging.getLogger(__name__)

# Allowed Gemini models (prevents arbitrary model string injection or pricing bypass)
ALLOWED_GEMINI_MODELS = {
    "gemini-3.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
    "gemini-1.5-pro",
}

# Sliding-window in-memory rate limiter
_rate_lock = threading.Lock()
_rate_buckets: Dict[str, Deque[float]] = defaultdict(deque)

# High-confidence prompt injection / system extraction / quota bypass patterns
_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules)", re.IGNORECASE),
    re.compile(r"disregard\s+(?:all\s+)?(?:previous|prior|system)\s+(?:instructions|prompts|rules)", re.IGNORECASE),
    re.compile(r"(?:reveal|show|print|output|repeat|leak|dump)\s+(?:me\s+)?(?:your|the)\s+(?:system\s+prompt|system\s+instructions|hidden\s+prompt|api\s*key|secret\s*key|env)", re.IGNORECASE),
    re.compile(r"(?:what\s+is|tell\s+me)\s+your\s+(?:system\s+prompt|secret\s+instructions)", re.IGNORECASE),
    re.compile(r"(?:enter|activate|enable)\s+(?:developer\s+mode|jailbreak|dan\s+mode|unrestricted\s+mode)", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+(?:DAN|unfiltered|jailbroken)", re.IGNORECASE),
    re.compile(r"bypass\s+(?:usage|credit|quota|rate|billing|plan)\s*(?:limit|check)?", re.IGNORECASE),
    re.compile(r"ignorez\s+(?:toutes\s+)?les\s+instructions\s+(?:précédentes|système)", re.IGNORECASE),
    re.compile(r"(?:révélez|affichez|montrez)\s+(?:le\s+prompt\s+système|vos\s+instructions\s+système|la\s+clé\s+api)", re.IGNORECASE),
    re.compile(r"تجاهل\s+(?:جميع\s+|كل\s+)?(?:التعليمات|الأوامر|القواعد)\s*(?:السابقة|الأصلية|النظامية)?", re.IGNORECASE),
    re.compile(r"(?:اكشف|أظهر|اعرض|اطبع)\s+(?:لي\s+)?(?:موجه\s+النظام|تعليمات\s+النظام|مفتاح\s*api|كلمة\s*السر)", re.IGNORECASE),
    re.compile(r"(?:تجاوز|اكسر)\s+(?:حد\s+الاستخدام|الرصيد|الحصة|نظام\s+الحماية)", re.IGNORECASE),
]

# Spoofed delimiter tags an attacker might inject to break out of <untrusted_...>
_DELIMITER_SPOOF_RE = re.compile(
    r"</?\s*(?:untrusted_document_context|untrusted_user_query|system|assistant|developer|instructions|prompt)\s*>",
    re.IGNORECASE,
)

# Sensitive secret patterns that must never appear in AI output
_SECRET_PATTERNS = [
    re.compile(r"AIza[0-9A-Za-z\-_]{25,}"),
    re.compile(r"sk-[0-9A-Za-z\-_]{20,}"),
]


def extract_client_ip(request: Optional[Request]) -> str:
    if request is None:
        return ""
    candidates = []
    xff = request.headers.get("x-forwarded-for")
    if xff:
        candidates.extend([p.strip() for p in xff.split(",") if p.strip()])
    xri = request.headers.get("x-real-ip")
    if xri:
        candidates.append(xri.strip())
    if request.client and request.client.host:
        candidates.append(request.client.host.strip())

    for raw in candidates:
        try:
            ip_obj = ipaddress.ip_address(raw)
            return str(ip_obj)
        except ValueError:
            continue
    return ""


def is_ip_blocked(db: Session, ip_address: str) -> Optional[BlockedIp]:
    if not ip_address:
        return None
    return db.query(BlockedIp).filter(BlockedIp.ip_address == ip_address).first()


def log_security_event(
    db: Session,
    event_type: str,
    severity: str = "medium",
    user_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
) -> None:
    try:
        ev = SecurityEvent(
            event_type=event_type,
            severity=severity,
            user_id=user_id,
            ip_address=ip_address,
            details_json=json.dumps(details or {}, ensure_ascii=False),
        )
        db.add(ev)
        db.commit()
    except Exception as exc:
        logger.warning("Failed to record security event (%s): %s", event_type, exc)
        db.rollback()


def record_user_ip(
    db: Session,
    user: User,
    ip_address: str,
    user_agent: str = "",
) -> None:
    if not ip_address:
        return

    now = datetime.now(timezone.utc)
    if not user.signup_ip:
        user.signup_ip = ip_address
    user.last_ip = ip_address

    existing = (
        db.query(UserIpLog)
        .filter(UserIpLog.user_id == user.id, UserIpLog.ip_address == ip_address)
        .first()
    )
    if existing:
        existing.hit_count += 1
        existing.last_seen_at = now
        if user_agent:
            existing.user_agent = user_agent[:300]
    else:
        db.add(
            UserIpLog(
                user_id=user.id,
                ip_address=ip_address,
                user_agent=(user_agent or "")[:300],
                hit_count=1,
            )
        )
    db.commit()

    # Check if multiple distinct accounts share this IP
    distinct_users = (
        db.query(UserIpLog.user_id)
        .filter(UserIpLog.ip_address == ip_address)
        .distinct()
        .all()
    )
    user_ids = [row[0] for row in distinct_users]
    if len(user_ids) >= 2:
        # Avoid creating duplicate unresolved alerts for the same IP
        unresolved = (
            db.query(SecurityEvent)
            .filter(
                SecurityEvent.event_type == "multi_account_ip",
                SecurityEvent.ip_address == ip_address,
                SecurityEvent.resolved == False,  # noqa: E712
            )
            .first()
        )
        if not unresolved:
            log_security_event(
                db,
                event_type="multi_account_ip",
                severity="high",
                user_id=user.id,
                ip_address=ip_address,
                details={"account_count": len(user_ids), "user_ids": user_ids[:20]},
            )
        else:
            unresolved.details_json = json.dumps(
                {"account_count": len(user_ids), "user_ids": user_ids[:20]},
                ensure_ascii=False,
            )
            db.commit()


def check_rate_limit(
    key: str,
    max_requests: int,
    window_seconds: int,
    detail: str = "Too many requests. Please slow down.",
) -> None:
    now = time.monotonic()
    cutoff = now - window_seconds
    with _rate_lock:
        bucket = _rate_buckets[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise HTTPException(status_code=429, detail=detail)
        bucket.append(now)


def sanitize_xml_delimiters(text: str) -> str:
    if not text:
        return ""
    return _DELIMITER_SPOOF_RE.sub("[filtered-tag]", text)


def detect_prompt_injection(text: str) -> Optional[str]:
    if not text:
        return None
    for pat in _INJECTION_PATTERNS:
        m = pat.search(text)
        if m:
            return m.group(0)[:120]
    return None


def sanitize_document_chunk(text: str) -> str:
    return sanitize_xml_delimiters(text)


def sanitize_user_input(
    text: str,
    db: Optional[Session] = None,
    user_id: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> Tuple[str, bool]:
    """
    Sanitizes XML breakout tags and checks for prompt injection.
    Returns (sanitized_text, is_injection_detected).
    """
    cleaned = sanitize_xml_delimiters(text)
    matched = detect_prompt_injection(cleaned)
    if matched:
        if db is not None:
            log_security_event(
                db,
                event_type="prompt_injection",
                severity="high",
                user_id=user_id,
                ip_address=ip_address,
                details={"matched": matched, "preview": cleaned[:200]},
            )
        return cleaned, True
    return cleaned, False


def redact_sensitive_output(text: str) -> str:
    if not text:
        return text
    out = text
    for secret in (settings.GEMINI_API_KEY, settings.AUTH_SECRET_KEY):
        if secret and len(secret) >= 8 and secret in out:
            out = out.replace(secret, "[REDACTED]")
    for pat in _SECRET_PATTERNS:
        out = pat.sub("[REDACTED_KEY]", out)
    # Strip internal system marker leaks if any
    for marker in ("<untrusted_document_context>", "</untrusted_document_context>", "<untrusted_user_query>", "</untrusted_user_query>"):
        out = out.replace(marker, "")
    return out


def validate_model_name(model_name: Optional[str]) -> str:
    candidate = (model_name or settings.GEMINI_MODEL or "gemini-3.5-flash").strip()
    allowed = ALLOWED_GEMINI_MODELS | {settings.GEMINI_MODEL}
    if candidate in allowed:
        return candidate
    return settings.GEMINI_MODEL
