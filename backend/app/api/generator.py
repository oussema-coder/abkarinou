import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.api.deps import get_user_id
from app.database.db import get_db
from app.models.models import GeneratedDocument, TeacherSettings
from app.schemas.schemas import (
    GenerateDocumentRequest,
    GeneratedDocumentOut,
    GeneratedDocumentUpdate,
)
from app.services.export_service import export_to_docx, export_to_pdf
from app.services.generation_service import generate_educational_document
from app.services.security_service import (
    check_rate_limit,
    extract_client_ip,
    sanitize_user_input,
    validate_model_name,
)
from app.services.usage_service import (
    record_ai_usage,
    release_ai_reservation,
    reserve_ai_budget,
)

router = APIRouter(prefix="/api/generator", tags=["generator"])


def _serialize_generated(doc: GeneratedDocument) -> GeneratedDocumentOut:
    return GeneratedDocumentOut(
        id=doc.id,
        title=doc.title,
        doc_type=doc.doc_type,
        subject=doc.subject,
        grade=doc.grade,
        language=doc.language,
        difficulty=doc.difficulty,
        prompt=doc.prompt,
        content=doc.content,
        answer_key=doc.answer_key,
        metadata=json.loads(doc.metadata_json or "{}"),
        project_id=doc.project_id,
        is_favorite=doc.is_favorite,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )


@router.post("/generate", response_model=GeneratedDocumentOut)
def generate_document(
    req: GenerateDocumentRequest,
    request: Request,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    client_ip = extract_client_ip(request)
    check_rate_limit(f"gen:{user_id}:{client_ip}", max_requests=15, window_seconds=60)

    _, is_injection = sanitize_user_input(req.prompt, db=db, user_id=user_id, ip_address=client_ip)
    if is_injection:
        raise HTTPException(
            status_code=400,
            detail="عذراً، تم رفض الطلب لاحتوائه على محاولة تجاوز تعليمات الأمان.",
        )

    settings_row = db.query(TeacherSettings).filter(TeacherSettings.user_id == user_id).first()
    preferred_model = validate_model_name(settings_row.preferred_model if settings_row else None)
    reserved = reserve_ai_budget(db, user_id, model_name=preferred_model, estimated_chars=len(req.prompt))

    try:
        title, content, answer_key, citations, usage = generate_educational_document(
            user_id=user_id,
            req=req,
            model_name=preferred_model,
        )
    except Exception as exc:
        release_ai_reservation(db, user_id, reserved)
        raise HTTPException(status_code=502, detail=str(exc))

    record_ai_usage(
        db,
        user_id,
        preferred_model,
        usage.get("prompt_tokens", 0),
        usage.get("completion_tokens", 0),
        reserved_amount=reserved,
    )

    meta = {
        "num_exercises": req.num_exercises,
        "student_age": req.student_age,
        "duration": req.duration,
        "learning_objectives": req.learning_objectives,
        "assessment_criteria": req.assessment_criteria,
        "additional_instructions": req.additional_instructions,
        "reference_document_ids": req.reference_document_ids or [],
        "sources": [c.model_dump() for c in citations],
        "token_usage": usage,
    }

    gen_doc = GeneratedDocument(
        user_id=user_id,
        title=title,
        doc_type=req.doc_type,
        subject=req.subject,
        grade=req.grade,
        language=req.language,
        difficulty=req.difficulty,
        prompt=req.prompt,
        content=content,
        answer_key=answer_key,
        metadata_json=json.dumps(meta),
        project_id=req.project_id,
    )
    db.add(gen_doc)
    db.commit()
    db.refresh(gen_doc)
    return _serialize_generated(gen_doc)


@router.get("/documents", response_model=List[GeneratedDocumentOut])
def list_generated_documents(
    search: Optional[str] = Query(default=None),
    doc_type: Optional[str] = Query(default=None),
    favorite: Optional[bool] = Query(default=None),
    project_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    q = db.query(GeneratedDocument).filter(GeneratedDocument.user_id == user_id)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter((GeneratedDocument.title.ilike(like)) | (GeneratedDocument.subject.ilike(like)))
    if doc_type:
        q = q.filter(GeneratedDocument.doc_type == doc_type)
    if favorite is not None:
        q = q.filter(GeneratedDocument.is_favorite == favorite)
    if project_id:
        q = q.filter(GeneratedDocument.project_id == project_id)
    items = q.order_by(GeneratedDocument.created_at.desc()).all()
    return [_serialize_generated(d) for d in items]


@router.get("/documents/{doc_id}", response_model=GeneratedDocumentOut)
def get_generated_document(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = (
        db.query(GeneratedDocument)
        .filter(GeneratedDocument.id == doc_id, GeneratedDocument.user_id == user_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Generated document not found")
    return _serialize_generated(doc)


@router.patch("/documents/{doc_id}", response_model=GeneratedDocumentOut)
def update_generated_document(
    doc_id: str,
    payload: GeneratedDocumentUpdate,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = (
        db.query(GeneratedDocument)
        .filter(GeneratedDocument.id == doc_id, GeneratedDocument.user_id == user_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Generated document not found")

    if payload.title is not None:
        doc.title = payload.title.strip()
    if payload.content is not None:
        doc.content = payload.content
    if payload.answer_key is not None:
        doc.answer_key = payload.answer_key
    if payload.is_favorite is not None:
        doc.is_favorite = payload.is_favorite
    if payload.project_id is not None:
        doc.project_id = payload.project_id or None

    db.commit()
    db.refresh(doc)
    return _serialize_generated(doc)


@router.post("/documents/{doc_id}/duplicate", response_model=GeneratedDocumentOut)
def duplicate_generated_document(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = (
        db.query(GeneratedDocument)
        .filter(GeneratedDocument.id == doc_id, GeneratedDocument.user_id == user_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Generated document not found")

    copy_doc = GeneratedDocument(
        user_id=user_id,
        title=f"{doc.title} (Copy)",
        doc_type=doc.doc_type,
        subject=doc.subject,
        grade=doc.grade,
        language=doc.language,
        difficulty=doc.difficulty,
        prompt=doc.prompt,
        content=doc.content,
        answer_key=doc.answer_key,
        metadata_json=doc.metadata_json,
        project_id=doc.project_id,
        is_favorite=False,
    )
    db.add(copy_doc)
    db.commit()
    db.refresh(copy_doc)
    return _serialize_generated(copy_doc)


@router.delete("/documents/{doc_id}")
def delete_generated_document(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = (
        db.query(GeneratedDocument)
        .filter(GeneratedDocument.id == doc_id, GeneratedDocument.user_id == user_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Generated document not found")
    db.delete(doc)
    db.commit()
    return {"deleted": True, "id": doc_id}


@router.get("/documents/{doc_id}/export/docx")
def export_generated_docx(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = (
        db.query(GeneratedDocument)
        .filter(GeneratedDocument.id == doc_id, GeneratedDocument.user_id == user_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Generated document not found")

    out_path = export_to_docx(
        doc_id=doc.id,
        title=doc.title,
        subject=doc.subject,
        grade=doc.grade,
        language=doc.language,
        content=doc.content,
        answer_key=doc.answer_key,
    )
    safe_dl = f"{doc.title[:60].replace(' ', '_')}.docx"
    return FileResponse(
        path=str(out_path),
        filename=safe_dl,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )


@router.get("/documents/{doc_id}/export/pdf")
def export_generated_pdf(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = (
        db.query(GeneratedDocument)
        .filter(GeneratedDocument.id == doc_id, GeneratedDocument.user_id == user_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Generated document not found")

    out_path = export_to_pdf(
        doc_id=doc.id,
        title=doc.title,
        subject=doc.subject,
        grade=doc.grade,
        language=doc.language,
        content=doc.content,
        answer_key=doc.answer_key,
    )
    safe_dl = f"{doc.title[:60].replace(' ', '_')}.pdf"
    return FileResponse(
        path=str(out_path),
        filename=safe_dl,
        media_type="application/pdf",
    )
