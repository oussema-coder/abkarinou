from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import admin, auth, billing, chat, documents, generator, projects
from app.core.config import settings
from app.database.db import init_db
from app.services.gemini_service import gemini_service

app = FastAPI(
    title="Ab9arino (عبقرينو) API",
    description="AI-Powered Educational Assistant & RAG Backend for Primary School Teachers",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "app": "Ab9arino (عبقرينو)",
        "model": settings.GEMINI_MODEL,
        "embedding_model": settings.GEMINI_EMBEDDING_MODEL,
        "api_key_configured": bool(
            settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "YOUR_NEW_SECRET_API_KEY"
        ),
    }


@app.get("/api/models")
def list_supported_models():
    try:
        models = gemini_service.list_models()
        return {"models": models, "default": settings.GEMINI_MODEL}
    except Exception as exc:
        return {"models": [settings.GEMINI_MODEL], "default": settings.GEMINI_MODEL, "error": str(exc)}


app.include_router(auth.router)
app.include_router(billing.router)
app.include_router(admin.router)
app.include_router(documents.router)
app.include_router(chat.router)
app.include_router(generator.router)
app.include_router(projects.router)
