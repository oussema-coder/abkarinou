import logging
import time
from typing import Any, Dict, List, Optional
import chromadb
from google import genai
from google.genai import types
from app.core.config import settings

logger = logging.getLogger(__name__)


class EmbeddingService:
    def __init__(self) -> None:
        self._genai_client: Optional[genai.Client] = None
        self._chroma_client: Optional[chromadb.PersistentClient] = None
        self._collection = None

    def _get_genai(self) -> genai.Client:
        if not settings.GEMINI_API_KEY or settings.GEMINI_API_KEY == "YOUR_NEW_SECRET_API_KEY":
            raise RuntimeError("GEMINI_API_KEY is not configured in backend/.env")
        if self._genai_client is None:
            self._genai_client = genai.Client(api_key=settings.GEMINI_API_KEY)
        return self._genai_client

    def _get_collection(self):
        if self._chroma_client is None:
            self._chroma_client = chromadb.PersistentClient(path=str(settings.chroma_path))
        if self._collection is None:
            self._collection = self._chroma_client.get_or_create_collection(
                name="ab9arino_chunks",
                metadata={"hnsw:space": "cosine"},
            )
        return self._collection

    def embed_texts(self, texts: List[str], task_type: str = "RETRIEVAL_DOCUMENT") -> List[List[float]]:
        if not texts:
            return []
        client = self._get_genai()
        all_embeddings: List[List[float]] = []
        batch_size = 40

        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            last_err: Optional[Exception] = None
            for attempt in range(3):
                try:
                    resp = client.models.embed_content(
                        model=settings.GEMINI_EMBEDDING_MODEL,
                        contents=batch,
                        config=types.EmbedContentConfig(task_type=task_type),
                    )
                    for emb in resp.embeddings:
                        all_embeddings.append(list(emb.values))
                    last_err = None
                    break
                except Exception as exc:
                    last_err = exc
                    if attempt < 2:
                        time.sleep(1.5 * (2 ** attempt))
            if last_err is not None:
                raise RuntimeError(f"Embedding generation failed: {last_err}") from last_err

        return all_embeddings

    def embed_query(self, query: str) -> List[float]:
        vectors = self.embed_texts([query], task_type="RETRIEVAL_QUERY")
        return vectors[0]

    def upsert_document_chunks(
        self,
        document_id: str,
        user_id: str,
        document_title: str,
        chunks: List[Dict[str, Any]],
    ) -> int:
        if not chunks:
            return 0
        collection = self._get_collection()
        texts = [c["text"] for c in chunks]
        embeddings = self.embed_texts(texts, task_type="RETRIEVAL_DOCUMENT")

        ids = [f"{document_id}_chunk_{c['chunk_index']}" for c in chunks]
        metadatas = [
            {
                "document_id": document_id,
                "user_id": user_id,
                "document_title": document_title,
                "page_number": int(c.get("page_number") or 1),
                "chunk_index": int(c["chunk_index"]),
            }
            for c in chunks
        ]

        # Upsert in batches to avoid Chroma limits
        batch_size = 100
        for i in range(0, len(ids), batch_size):
            collection.upsert(
                ids=ids[i : i + batch_size],
                embeddings=embeddings[i : i + batch_size],
                documents=texts[i : i + batch_size],
                metadatas=metadatas[i : i + batch_size],
            )
        return len(chunks)

    def delete_document_chunks(self, document_id: str) -> None:
        collection = self._get_collection()
        try:
            collection.delete(where={"document_id": document_id})
        except Exception as exc:
            logger.warning("Failed deleting chunks for %s: %s", document_id, exc)

    def user_has_indexed_chunks(
        self,
        user_id: str,
        document_ids: Optional[List[str]] = None,
    ) -> bool:
        collection = self._get_collection()
        if collection.count() == 0:
            return False

        if document_ids and len(document_ids) > 0:
            where_filter: Dict[str, Any] = {
                "$and": [
                    {"user_id": user_id},
                    {"document_id": {"$in": document_ids}},
                ]
            }
        else:
            where_filter = {"user_id": user_id}

        res = collection.get(where=where_filter, limit=1, include=[])
        return len(res.get("ids") or []) > 0

    def query_chunks(
        self,
        user_id: str,
        query_text: str,
        document_ids: Optional[List[str]] = None,
        top_k: int = 6,
    ) -> List[Dict[str, Any]]:
        collection = self._get_collection()
        if collection.count() == 0:
            return []

        query_embedding = self.embed_query(query_text)

        if document_ids and len(document_ids) > 0:
            where_filter: Dict[str, Any] = {
                "$and": [
                    {"user_id": user_id},
                    {"document_id": {"$in": document_ids}},
                ]
            }
        else:
            where_filter = {"user_id": user_id}

        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=top_k,
            where=where_filter,
            include=["documents", "metadatas", "distances"],
        )

        docs = (results.get("documents") or [[]])[0]
        metas = (results.get("metadatas") or [[]])[0]
        dists = (results.get("distances") or [[]])[0]

        hits: List[Dict[str, Any]] = []
        for text, meta, dist in zip(docs, metas, dists):
            # Cosine distance in [0, 2]; similarity = 1 - dist
            similarity = max(0.0, min(1.0, 1.0 - float(dist)))
            hits.append(
                {
                    "document_id": meta.get("document_id", ""),
                    "document_title": meta.get("document_title", ""),
                    "page_number": meta.get("page_number"),
                    "chunk_index": int(meta.get("chunk_index", 0)),
                    "text": text,
                    "score": round(similarity, 4),
                }
            )
        return hits


embedding_service = EmbeddingService()
