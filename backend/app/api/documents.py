import uuid
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.api.deps import get_user_id
from app.core.config import settings
from app.database.db import get_db
from app.models.models import Document
from app.schemas.schemas import DocumentOut, DocumentUpdate
from app.services.document_service import (
    chunk_pages,
    compute_sha256,
    extract_pages_from_file,
    validate_upload,
)
from app.services.embedding_service import embedding_service
from app.services.security_service import check_rate_limit, extract_client_ip
from app.services.usage_service import check_ai_budget, check_upload_limits

router = APIRouter(prefix="/api/documents", tags=["documents"])


def _index_document_sync(db: Session, doc: Document) -> Document:
    try:
        doc.status = "processing"
        doc.error_message = None
        db.commit()

        pages = extract_pages_from_file(Path(doc.file_path), doc.file_type)
        if not pages:
            raise ValueError("No readable text could be extracted from this document.")

        chunks = chunk_pages(pages)
        if not chunks:
            raise ValueError("Document produced zero text chunks.")

        embedding_service.delete_document_chunks(doc.id)
        indexed_count = embedding_service.upsert_document_chunks(
            document_id=doc.id,
            user_id=doc.user_id,
            document_title=doc.title,
            chunks=chunks,
        )

        preview_text = "\n\n".join(p["text"] for p in pages[:2])[:2000]
        doc.page_count = len(pages)
        doc.chunk_count = indexed_count
        doc.extracted_preview = preview_text
        doc.status = "indexed"
        doc.error_message = None
        db.commit()
        db.refresh(doc)
        return doc
    except Exception as exc:
        doc.status = "failed"
        doc.error_message = str(exc)[:500]
        db.commit()
        db.refresh(doc)
        return doc


@router.post("/upload", response_model=DocumentOut)
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    title: Optional[str] = Form(default=None),
    subject: Optional[str] = Form(default=None),
    grade: Optional[str] = Form(default=None),
    project_id: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    client_ip = extract_client_ip(request)
    check_rate_limit(f"upload:{user_id}:{client_ip}", max_requests=20, window_seconds=300)
    check_ai_budget(db, user_id)
    content = await file.read()
    check_upload_limits(db, user_id, len(content))
    try:
        safe_name, file_type = validate_upload(file.filename or "document.txt", content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    file_hash = compute_sha256(content)
    existing = (
        db.query(Document)
        .filter(Document.user_id == user_id, Document.file_hash == file_hash)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"This document is already uploaded as '{existing.title}'. Duplicate indexing is prevented.",
        )

    doc_id = str(uuid.uuid4())
    stored_path = settings.uploads_path / f"{doc_id}_{safe_name}"
    stored_path.write_bytes(content)

    doc_title = (title or Path(safe_name).stem).strip()[:250] or safe_name
    doc = Document(
        id=doc_id,
        user_id=user_id,
        title=doc_title,
        filename=safe_name,
        file_path=str(stored_path),
        file_type=file_type,
        file_size=len(content),
        file_hash=file_hash,
        status="pending",
        subject=subject,
        grade=grade,
        project_id=project_id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    doc = _index_document_sync(db, doc)
    return doc


@router.get("", response_model=List[DocumentOut])
def list_documents(
    search: Optional[str] = Query(default=None),
    file_type: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    favorite: Optional[bool] = Query(default=None),
    project_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    q = db.query(Document).filter(Document.user_id == user_id)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter((Document.title.ilike(like)) | (Document.filename.ilike(like)))
    if file_type:
        q = q.filter(Document.file_type == file_type.lower())
    if status:
        q = q.filter(Document.status == status)
    if favorite is not None:
        q = q.filter(Document.is_favorite == favorite)
    if project_id:
        q = q.filter(Document.project_id == project_id)
    return q.order_by(Document.created_at.desc()).all()


@router.get("/{doc_id}", response_model=DocumentOut)
def get_document(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


@router.patch("/{doc_id}", response_model=DocumentOut)
def update_document(
    doc_id: str,
    payload: DocumentUpdate,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if payload.title is not None:
        doc.title = payload.title.strip()
    if payload.subject is not None:
        doc.subject = payload.subject
    if payload.grade is not None:
        doc.grade = payload.grade
    if payload.project_id is not None:
        doc.project_id = payload.project_id or None
    if payload.is_favorite is not None:
        doc.is_favorite = payload.is_favorite

    db.commit()
    db.refresh(doc)
    return doc


@router.post("/{doc_id}/reindex", response_model=DocumentOut)
def reindex_document(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not Path(doc.file_path).exists():
        raise HTTPException(status_code=404, detail="Original file no longer exists on disk")
    return _index_document_sync(db, doc)


@router.get("/{doc_id}/download")
def download_document(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    p = Path(doc.file_path)
    if not p.exists():
        raise HTTPException(status_code=404, detail="File not found on disk")
    return FileResponse(path=str(p), filename=doc.filename)


@router.delete("/{doc_id}")
def delete_document(
    doc_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user_id).first()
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
