import hashlib
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Tuple
import pymupdf  # PyMuPDF
from docx import Document as DocxDocument
from pptx import Presentation
from PIL import Image
import io
from app.core.config import settings
from app.services.gemini_service import gemini_service

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".doc", ".pptx", ".txt"}


def sanitize_filename(filename: str) -> str:
    name = Path(filename).name
    name = re.sub(r"[^\w\-. \u0600-\u06FF]", "_", name)
    name = re.sub(r"\s+", "_", name).strip("._")
    return name or "document"


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _try_ocr_image(image_bytes: bytes) -> str:
    """Try Tesseract OCR first if available, otherwise fall back to Gemini Vision OCR."""
    try:
        import pytesseract
        img = Image.open(io.BytesIO(image_bytes))
        text = pytesseract.image_to_string(img, lang="ara+fra+eng").strip()
        if len(text) >= 15:
            return text
    except Exception:
        pass

    try:
        return gemini_service.ocr_image_bytes(image_bytes, mime_type="image/png")
    except Exception as exc:
        logger.warning("Gemini OCR fallback failed: %s", exc)
        return ""


def extract_pages_from_file(file_path: Path, file_type: str) -> List[Dict[str, Any]]:
    """
    Returns a list of {"page_number": int, "text": str}.
    """
    ext = file_type.lower().lstrip(".")
    pages: List[Dict[str, Any]] = []

    if ext == "pdf":
        doc = pymupdf.open(str(file_path))
        try:
            for idx, page in enumerate(doc):
                text = (page.get_text("text") or "").strip()
                if len(text) < 25:
                    # Likely scanned page -> render and OCR
                    pix = page.get_pixmap(dpi=150)
                    ocr_text = _try_ocr_image(pix.tobytes("png"))
                    if ocr_text:
                        text = ocr_text
                if text:
                    pages.append({"page_number": idx + 1, "text": text})
        finally:
            doc.close()

    elif ext in ("docx", "doc"):
        try:
            doc = DocxDocument(str(file_path))
        except Exception as exc:
            if ext == "doc":
                raise ValueError(
                    "Legacy binary .doc files are not directly readable without LibreOffice; please convert to .docx or .pdf."
                ) from exc
            raise

        blocks: List[str] = []
        for p in doc.paragraphs:
            t = p.text.strip()
            if t:
                blocks.append(t)
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    blocks.append(row_text)

        full_text = "\n".join(blocks).strip()
        if full_text:
            # Group into logical pages of ~1800 characters
            page_size = 1800
            for i in range(0, len(full_text), page_size):
                pages.append({
                    "page_number": (i // page_size) + 1,
                    "text": full_text[i : i + page_size].strip(),
                })

    elif ext == "pptx":
        prs = Presentation(str(file_path))
        for idx, slide in enumerate(prs.slides):
            slide_texts: List[str] = []
            for shape in slide.shapes:
                if shape.has_text_frame:
                    t = shape.text_frame.text.strip()
                    if t:
                        slide_texts.append(t)
                if shape.has_table:
                    for row in shape.table.rows:
                        rt = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                        if rt:
                            slide_texts.append(rt)
            combined = "\n".join(slide_texts).strip()
            if combined:
                pages.append({"page_number": idx + 1, "text": combined})

    elif ext == "txt":
        raw = file_path.read_bytes()
        text = ""
        for enc in ("utf-8", "utf-8-sig", "cp1256", "latin-1"):
            try:
                text = raw.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        text = text.strip()
        if text:
            page_size = 1800
            for i in range(0, len(text), page_size):
                pages.append({
                    "page_number": (i // page_size) + 1,
                    "text": text[i : i + page_size].strip(),
                })
    else:
        raise ValueError(f"Unsupported file type: {file_type}")

    return pages


def chunk_pages(
    pages: List[Dict[str, Any]],
    chunk_size: int = 900,
    overlap: int = 150,
) -> List[Dict[str, Any]]:
    """
    Splits extracted pages into overlapping semantic chunks preserving page_number.
    """
    chunks: List[Dict[str, Any]] = []
    chunk_index = 0

    for page in pages:
        page_num = page["page_number"]
        text = re.sub(r"\n{3,}", "\n\n", page["text"]).strip()
        if not text:
            continue

        if len(text) <= chunk_size:
            chunks.append({
                "chunk_index": chunk_index,
                "page_number": page_num,
                "text": text,
            })
            chunk_index += 1
            continue

        start = 0
        while start < len(text):
            end = min(len(text), start + chunk_size)
            if end < len(text):
                # Try breaking at a sentence or newline boundary
                for sep in ("\n\n", "\n", ". ", "، ", "؛ ", " "):
                    pos = text.rfind(sep, start + int(chunk_size * 0.5), end)
                    if pos != -1:
                        end = pos + len(sep)
                        break

            piece = text[start:end].strip()
            if piece:
                chunks.append({
                    "chunk_index": chunk_index,
                    "page_number": page_num,
                    "text": piece,
                })
                chunk_index += 1

            if end >= len(text):
                break
            start = max(start + 1, end - overlap)

    return chunks


def validate_upload(filename: str, content: bytes) -> Tuple[str, str]:
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file format '{ext}'. Allowed formats: PDF, DOCX, DOC, PPTX, TXT."
        )
    if len(content) == 0:
        raise ValueError("Uploaded file is empty.")
    if len(content) > settings.max_upload_bytes:
        raise ValueError(
            f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB."
        )
    return sanitize_filename(filename), ext.lstrip(".")
