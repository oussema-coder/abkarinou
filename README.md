# عبقرينو | Ab9arino

**عبقرينو، رفيقك الذكي في عالم التعليم**

AI-Powered Educational Assistant & RAG Platform for Primary School Teachers.

## Features

- **Real RAG Pipeline**: Upload PDF, DOCX, PPTX, or TXT educational documents (with OCR fallback for scanned PDFs), chunk with page numbers, embed via `gemini-embedding-001`, store in ChromaDB, and get grounded answers with verified document & page citations.
- **AI Assistant (عبقرينو)**: Streaming multilingual chat (Arabic RTL, French, English) with document scoping, conversation history, copy, regenerate, and stop generation.
- **Document Generator**: Create lessons, lesson plans, worksheets, exercises, exams, quizzes, revision sheets, summaries, and weekly plans tailored to primary-school grades (including Tunisian primary school levels), with optional RAG grounding, live editing, and professional **DOCX & PDF export** (including separate Answer Key pages).
- **Document & Project Management**: Search, filter, rename, preview, re-index, favorite, organize into projects, and delete documents with their vector embeddings.

## Project Structure

```text
ABKARINOLLM/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (documents, chat, generator, projects)
│   │   ├── core/           # Settings & configuration
│   │   ├── database/       # SQLite SQLAlchemy setup
│   │   ├── models/         # ORM models
│   │   ├── schemas/        # Pydantic schemas
│   │   ├── services/       # Gemini, Embeddings, Document/OCR, RAG, Generation, Export
│   │   └── main.py         # FastAPI entry point
│   ├── .env                # Local secrets (gitignored)
│   └── requirements.txt
├── frontend/
│   ├── app/                # Next.js App Router pages
│   ├── components/         # UI components, sidebar, Logo, markdown renderer
│   ├── lib/                # API client, i18n dictionary, educational constants
│   └── types/              # TypeScript interfaces
├── storage/                # Persistent uploads, ChromaDB, SQLite DB, exports
├── .env.example
└── .gitignore
```

## Quick Start

### 1. Backend (FastAPI)

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Next.js)

```powershell
cd frontend
npm run dev
```

Open `http://localhost:3000`.
