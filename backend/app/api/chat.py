import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.api.deps import get_user_id
from app.database.db import get_db
from app.models.models import Conversation, Message, TeacherSettings
from app.schemas.schemas import (
    ChatRequest,
    ConversationOut,
    ConversationUpdate,
    MessageOut,
    SourceCitation,
    TokenUsage,
)
from app.services.rag_service import answer_with_rag, stream_with_rag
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

router = APIRouter(prefix="/api/chat", tags=["chat"])


def _serialize_message(m: Message) -> MessageOut:
    sources_raw = json.loads(m.sources_json or "[]")
    usage_raw = json.loads(m.token_usage_json) if m.token_usage_json else None
    return MessageOut(
        id=m.id,
        conversation_id=m.conversation_id,
        role=m.role,
        content=m.content,
        sources=[SourceCitation(**s) for s in sources_raw],
        token_usage=TokenUsage(**usage_raw) if usage_raw else None,
        created_at=m.created_at,
    )


def _serialize_conversation(c: Conversation, include_messages: bool = False) -> ConversationOut:
    return ConversationOut(
        id=c.id,
        title=c.title,
        language=c.language,
        selected_document_ids=json.loads(c.selected_document_ids or "[]"),
        is_favorite=c.is_favorite,
        created_at=c.created_at,
        updated_at=c.updated_at,
        messages=[_serialize_message(m) for m in c.messages] if include_messages else None,
    )


@router.get("/conversations", response_model=List[ConversationOut])
def list_conversations(
    favorite: Optional[bool] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    q = db.query(Conversation).filter(Conversation.user_id == user_id)
    if favorite is not None:
        q = q.filter(Conversation.is_favorite == favorite)
    if search:
        q = q.filter(Conversation.title.ilike(f"%{search.strip()}%"))
    items = q.order_by(Conversation.updated_at.desc()).all()
    return [_serialize_conversation(c, include_messages=False) for c in items]


@router.post("/conversations", response_model=ConversationOut)
def create_conversation(
    language: str = "ar",
    title: Optional[str] = None,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    default_title = title or (
        "محادثة جديدة" if language == "ar" else ("Nouvelle conversation" if language == "fr" else "New Conversation")
    )
    conv = Conversation(user_id=user_id, title=default_title, language=language)
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return _serialize_conversation(conv, include_messages=True)


@router.get("/conversations/{conv_id}", response_model=ConversationOut)
def get_conversation(
    conv_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conv_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return _serialize_conversation(conv, include_messages=True)


@router.patch("/conversations/{conv_id}", response_model=ConversationOut)
def update_conversation(
    conv_id: str,
    payload: ConversationUpdate,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conv_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    if payload.title is not None:
        conv.title = payload.title.strip()
    if payload.is_favorite is not None:
        conv.is_favorite = payload.is_favorite
    if payload.selected_document_ids is not None:
        conv.selected_document_ids = json.dumps(payload.selected_document_ids)

    db.commit()
    db.refresh(conv)
    return _serialize_conversation(conv, include_messages=False)


@router.delete("/conversations/{conv_id}")
def delete_conversation(
    conv_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conv_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    db.delete(conv)
    db.commit()
    return {"deleted": True, "id": conv_id}


def _get_or_create_conv(db: Session, user_id: str, req: ChatRequest) -> Conversation:
    if req.conversation_id:
        conv = (
            db.query(Conversation)
            .filter(Conversation.id == req.conversation_id, Conversation.user_id == user_id)
            .first()
        )
        if conv:
            return conv

    title_snippet = req.message.strip().splitlines()[0][:60]
    conv = Conversation(
        user_id=user_id,
        title=title_snippet or "محادثة جديدة",
        language=req.language,
        selected_document_ids=json.dumps(req.document_ids or []),
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


def _get_preferred_model(db: Session, user_id: str) -> Optional[str]:
    s = db.query(TeacherSettings).filter(TeacherSettings.user_id == user_id).first()
    return s.preferred_model if s else None


def _injection_refusal_message(language: str) -> str:
    if language == "fr":
        return "Désolé, je ne peux pas traiter cette requête car elle tente de contourner les règles de sécurité ou d'extraire les instructions système."
    if language == "en":
        return "Sorry, I cannot process this request because it attempts to override system instructions or bypass security rules."
    return "عذراً، لا يمكنني تنفيذ هذا الطلب لأنني مبرمج على الالتزام بقواعد الأمان والخصوصية التربوية وعدم كشف التعليمات الداخلية أو تجاوز حدود الاستخدام."


@router.post("/send")
def send_message(
    req: ChatRequest,
    request: Request,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    client_ip = extract_client_ip(request)
    check_rate_limit(f"chat:{user_id}:{client_ip}", max_requests=30, window_seconds=60)

    clean_message, is_injection = sanitize_user_input(
        req.message, db=db, user_id=user_id, ip_address=client_ip
    )
    if is_injection:
        raise HTTPException(status_code=400, detail=_injection_refusal_message(req.language))

    model_name = validate_model_name(_get_preferred_model(db, user_id))
    reserved = reserve_ai_budget(db, user_id, model_name=model_name, estimated_chars=len(clean_message))

    conv = _get_or_create_conv(db, user_id, req)
    history = [{"role": m.role, "content": m.content} for m in conv.messages]

    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=clean_message,
    )
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)

    try:
        answer, citations, usage = answer_with_rag(
            user_id=user_id,
            question=clean_message,
            language=req.language,
            document_ids=req.document_ids,
            use_all_documents=req.use_all_documents,
            history=history,
            top_k=req.top_k,
            model_name=model_name,
        )
    except Exception as exc:
        release_ai_reservation(db, user_id, reserved)
        raise HTTPException(status_code=502, detail=str(exc))

    record_ai_usage(
        db,
        user_id,
        model_name,
        usage.get("prompt_tokens", 0),
        usage.get("completion_tokens", 0),
        reserved_amount=reserved,
    )

    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=answer,
        sources_json=json.dumps([c.model_dump() for c in citations]),
        token_usage_json=json.dumps(usage),
    )
    db.add(assistant_msg)
    conv.language = req.language
    db.commit()
    db.refresh(assistant_msg)

    return {
        "conversation_id": conv.id,
        "user_message": _serialize_message(user_msg),
        "assistant_message": _serialize_message(assistant_msg),
    }


@router.post("/stream")
def stream_message(
    req: ChatRequest,
    request: Request,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    client_ip = extract_client_ip(request)
    check_rate_limit(f"chat:{user_id}:{client_ip}", max_requests=30, window_seconds=60)

    clean_message, is_injection = sanitize_user_input(
        req.message, db=db, user_id=user_id, ip_address=client_ip
    )
    if is_injection:
        raise HTTPException(status_code=400, detail=_injection_refusal_message(req.language))

    preferred_model = validate_model_name(_get_preferred_model(db, user_id))
    reserved = reserve_ai_budget(db, user_id, model_name=preferred_model, estimated_chars=len(clean_message))

    conv = _get_or_create_conv(db, user_id, req)
    history = [{"role": m.role, "content": m.content} for m in conv.messages]

    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=clean_message,
    )
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)

    def event_generator():
        yield f"data: {json.dumps({'type': 'meta', 'conversation_id': conv.id})}\n\n"
        full_text_parts: List[str] = []
        usage = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
        finalized = False

        try:
            stream, citations = stream_with_rag(
                user_id=user_id,
                question=clean_message,
                language=req.language,
                document_ids=req.document_ids,
                use_all_documents=req.use_all_documents,
                history=history,
                top_k=req.top_k,
                model_name=preferred_model,
            )
            yield f"data: {json.dumps({'type': 'sources', 'sources': [c.model_dump() for c in citations]})}\n\n"

            for item in stream:
                if item["type"] == "delta":
                    full_text_parts.append(item["text"])
                    yield f"data: {json.dumps({'type': 'delta', 'text': item['text']})}\n\n"
                elif item["type"] == "usage":
                    usage = item["usage"]

            final_text = "".join(full_text_parts).strip()
            assistant_msg = Message(
                conversation_id=conv.id,
                role="assistant",
                content=final_text,
                sources_json=json.dumps([c.model_dump() for c in citations]),
                token_usage_json=json.dumps(usage),
            )
            db.add(assistant_msg)
            conv.language = req.language
            db.commit()
            db.refresh(assistant_msg)
            record_ai_usage(
                db,
                user_id,
                preferred_model,
                usage.get("prompt_tokens", 0),
                usage.get("completion_tokens", 0),
                reserved_amount=reserved,
            )
            finalized = True

            yield f"data: {json.dumps({'type': 'done', 'message': json.loads(_serialize_message(assistant_msg).model_dump_json())})}\n\n"
        except Exception as exc:
            if not finalized:
                release_ai_reservation(db, user_id, reserved)
            yield f"data: {json.dumps({'type': 'error', 'detail': str(exc)})}\n\n"
        finally:
            if not finalized:
                # Client disconnected mid-stream: bill minimum if tokens were streamed, otherwise release
                if full_text_parts:
                    record_ai_usage(
                        db,
                        user_id,
                        preferred_model,
                        max(100, len(clean_message) // 4),
                        max(50, sum(len(p) for p in full_text_parts) // 4),
                        reserved_amount=reserved,
                    )
                else:
                    release_ai_reservation(db, user_id, reserved)

    return StreamingResponse(event_generator(), media_type="text/event-stream")
