import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.database.db import Base


def utcnow():
    return datetime.now(timezone.utc)


def new_uuid():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String(128), primary_key=True)  # Google 'sub'
    email = Column(String(255), nullable=False, unique=True, index=True)
    name = Column(String(255), nullable=False)
    picture = Column(String(500), nullable=True)
    plan = Column(String(20), nullable=False, default="free")  # free | premium
    premium_expires_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    is_admin = Column(Boolean, nullable=False, default=False)
    ai_requests_today = Column(Integer, nullable=False, default=0)
    ai_requests_total = Column(Integer, nullable=False, default=0)
    tokens_today = Column(Integer, nullable=False, default=0)
    tokens_total = Column(Integer, nullable=False, default=0)
    credits_used_today = Column(Float, nullable=False, default=0.0)
    credits_used_total = Column(Float, nullable=False, default=0.0)
    reserved_credits = Column(Float, nullable=False, default=0.0)
    voice_seconds_today = Column(Integer, nullable=False, default=0)
    voice_seconds_total = Column(Integer, nullable=False, default=0)
    last_usage_date = Column(String(20), nullable=True)
    signup_ip = Column(String(64), nullable=True)
    last_ip = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    last_login_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class UserIpLog(Base):
    __tablename__ = "user_ip_logs"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(128), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ip_address = Column(String(64), nullable=False, index=True)
    user_agent = Column(String(300), nullable=True)
    hit_count = Column(Integer, nullable=False, default=1)
    first_seen_at = Column(DateTime(timezone=True), default=utcnow)
    last_seen_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class BlockedIp(Base):
    __tablename__ = "blocked_ips"

    ip_address = Column(String(64), primary_key=True)
    reason = Column(String(300), nullable=False, default="Blocked by administrator")
    blocked_by = Column(String(128), nullable=True)
    blocked_at = Column(DateTime(timezone=True), default=utcnow)


class SecurityEvent(Base):
    __tablename__ = "security_events"

    id = Column(String(36), primary_key=True, default=new_uuid)
    event_type = Column(String(64), nullable=False, index=True)  # prompt_injection | multi_account_ip | rate_limit | promo_bruteforce | blocked_ip_hit | usage_bypass_attempt
    severity = Column(String(20), nullable=False, default="medium")  # low | medium | high | critical
    user_id = Column(String(128), nullable=True, index=True)
    ip_address = Column(String(64), nullable=True, index=True)
    details_json = Column(Text, nullable=False, default="{}")
    resolved = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class SiteConfig(Base):
    __tablename__ = "site_config"

    id = Column(String(32), primary_key=True, default="global")
    free_daily_ai_limit = Column(Integer, nullable=False, default=500)
    premium_daily_ai_limit = Column(Integer, nullable=False, default=10000)
    free_daily_voice_minutes = Column(Integer, nullable=False, default=5)
    premium_daily_voice_minutes = Column(Integer, nullable=False, default=60)
    free_max_files = Column(Integer, nullable=False, default=5)
    premium_max_files = Column(Integer, nullable=False, default=100)
    free_max_upload_mb = Column(Integer, nullable=False, default=10)
    premium_max_upload_mb = Column(Integer, nullable=False, default=25)
    premium_price_label = Column(String(120), nullable=False, default="29 TND / شهر")
    whatsapp_numbers_json = Column(Text, nullable=False, default="[]")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class PromoCode(Base):
    __tablename__ = "promo_codes"

    code = Column(String(10), primary_key=True)
    offer_label = Column(String(200), nullable=False, default="اشتراك مميز")
    duration_days = Column(Integer, nullable=False, default=30)
    max_uses = Column(Integer, nullable=False, default=1)
    uses_count = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class CodeRedemption(Base):
    __tablename__ = "code_redemptions"

    id = Column(String(36), primary_key=True, default=new_uuid)
    code = Column(String(10), ForeignKey("promo_codes.code", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(128), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    redeemed_at = Column(DateTime(timezone=True), default=utcnow)


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(64), nullable=False, default="default_teacher", index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    subject = Column(String(100), nullable=True)
    grade = Column(String(100), nullable=True)
    color = Column(String(20), nullable=False, default="#2563EB")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Document(Base):
    __tablename__ = "documents"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(64), nullable=False, default="default_teacher", index=True)
    title = Column(String(255), nullable=False)
    filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_type = Column(String(20), nullable=False)
    file_size = Column(Integer, nullable=False, default=0)
    file_hash = Column(String(64), nullable=False, index=True)
    status = Column(String(30), nullable=False, default="pending")  # pending, processing, indexed, failed
    error_message = Column(Text, nullable=True)
    chunk_count = Column(Integer, nullable=False, default=0)
    page_count = Column(Integer, nullable=False, default=0)
    extracted_preview = Column(Text, nullable=True)
    subject = Column(String(100), nullable=True)
    grade = Column(String(100), nullable=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)
    is_favorite = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(64), nullable=False, default="default_teacher", index=True)
    title = Column(String(255), nullable=False, default="محادثة جديدة")
    language = Column(String(10), nullable=False, default="ar")
    selected_document_ids = Column(Text, nullable=False, default="[]")
    is_favorite = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    messages = relationship(
        "Message",
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="Message.created_at",
    )


class Message(Base):
    __tablename__ = "messages"

    id = Column(String(36), primary_key=True, default=new_uuid)
    conversation_id = Column(String(36), ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # user | assistant
    content = Column(Text, nullable=False)
    sources_json = Column(Text, nullable=False, default="[]")
    token_usage_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    conversation = relationship("Conversation", back_populates="messages")


class GeneratedDocument(Base):
    __tablename__ = "generated_documents"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(64), nullable=False, default="default_teacher", index=True)
    title = Column(String(255), nullable=False)
    doc_type = Column(String(50), nullable=False)
    subject = Column(String(100), nullable=False)
    grade = Column(String(100), nullable=False)
    language = Column(String(10), nullable=False, default="ar")
    difficulty = Column(String(30), nullable=False, default="medium")
    prompt = Column(Text, nullable=False)
    content = Column(Text, nullable=False)
    answer_key = Column(Text, nullable=True)
    metadata_json = Column(Text, nullable=False, default="{}")
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)
    is_favorite = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class TeacherSettings(Base):
    __tablename__ = "teacher_settings"

    user_id = Column(String(64), primary_key=True, default="default_teacher")
    interface_language = Column(String(10), nullable=False, default="ar")
    dark_mode = Column(Boolean, nullable=False, default=False)
    default_grade = Column(String(100), nullable=False, default="السنة الرابعة ابتدائي")
    default_subject = Column(String(100), nullable=False, default="الرياضيات")
    grade_system = Column(String(30), nullable=False, default="tunisian")
    preferred_model = Column(String(100), nullable=False, default="gemini-3.5-flash")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
