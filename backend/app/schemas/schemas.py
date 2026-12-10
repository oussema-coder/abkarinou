from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SourceCitation(BaseModel):
    document_id: str
    document_title: str
    page_number: Optional[int] = None
    chunk_index: int = 0
    snippet: str
    score: float = 0.0


class TokenUsage(BaseModel):
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0


# --- Documents ---
class DocumentOut(BaseModel):
    id: str
    title: str
    filename: str
    file_type: str
    file_size: int
    status: str
    error_message: Optional[str] = None
    chunk_count: int
    page_count: int
    extracted_preview: Optional[str] = None
    subject: Optional[str] = None
    grade: Optional[str] = None
    project_id: Optional[str] = None
    is_favorite: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    subject: Optional[str] = None
    grade: Optional[str] = None
    project_id: Optional[str] = None
    is_favorite: Optional[bool] = None


# --- Chat / RAG ---
class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=60000)
    language: str = Field(default="ar", pattern="^(ar|fr|en)$")
    document_ids: Optional[List[str]] = None  # None or empty => search all indexed docs
    use_all_documents: bool = True
    top_k: int = Field(default=6, ge=1, le=15)


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    sources: List[SourceCitation] = []
    token_usage: Optional[TokenUsage] = None
    created_at: datetime


class ConversationOut(BaseModel):
    id: str
    title: str
    language: str
    selected_document_ids: List[str] = []
    is_favorite: bool
    created_at: datetime
    updated_at: datetime
    messages: Optional[List[MessageOut]] = None


class ConversationUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    is_favorite: Optional[bool] = None
    selected_document_ids: Optional[List[str]] = None


# --- Document Generator ---
class GenerateDocumentRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=60000)
    doc_type: str = Field(default="lesson")
    subject: str = Field(default="الرياضيات")
    grade: str = Field(default="السنة الرابعة ابتدائي")
    language: str = Field(default="ar", pattern="^(ar|fr|en)$")
    difficulty: str = Field(default="progressive")
    num_exercises: Optional[int] = Field(default=5, ge=1, le=30)
    student_age: Optional[str] = None
    duration: Optional[str] = None
    learning_objectives: Optional[str] = None
    assessment_criteria: Optional[str] = None
    additional_instructions: Optional[str] = None
    reference_document_ids: Optional[List[str]] = None
    include_answer_key: bool = True
    project_id: Optional[str] = None


class GeneratedDocumentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    content: Optional[str] = None
    answer_key: Optional[str] = None
    is_favorite: Optional[bool] = None
    project_id: Optional[str] = None


class GeneratedDocumentOut(BaseModel):
    id: str
    title: str
    doc_type: str
    subject: str
    grade: str
    language: str
    difficulty: str
    prompt: str
    content: str
    answer_key: Optional[str] = None
    metadata: Dict[str, Any] = {}
    project_id: Optional[str] = None
    is_favorite: bool
    created_at: datetime
    updated_at: datetime


# --- Projects ---
class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    subject: Optional[str] = None
    grade: Optional[str] = None
    color: str = "#2563EB"


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = None
    subject: Optional[str] = None
    grade: Optional[str] = None
    color: Optional[str] = None


class ProjectOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    subject: Optional[str] = None
    grade: Optional[str] = None
    color: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# --- Settings ---
class TeacherSettingsOut(BaseModel):
    interface_language: str
    dark_mode: bool
    default_grade: str
    default_subject: str
    grade_system: str
    preferred_model: str

    class Config:
        from_attributes = True


class TeacherSettingsUpdate(BaseModel):
    interface_language: Optional[str] = Field(default=None, pattern="^(ar|fr|en)$")
    dark_mode: Optional[bool] = None
    default_grade: Optional[str] = None
    default_subject: Optional[str] = None
    grade_system: Optional[str] = Field(default=None, pattern="^(tunisian|standard)$")
    preferred_model: Optional[str] = None
