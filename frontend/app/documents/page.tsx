"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Upload,
  Search,
  FileText,
  Trash2,
  RefreshCw,
  Download,
  Eye,
  Edit3,
  Star,
  MessageCircleQuestion,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  Loader2,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { GRADES_TUNISIAN, SUBJECTS } from "@/lib/constants";
import { DocumentItem } from "@/types";

export default function DocumentsPage() {
  const { lang, t } = useApp();
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadSubject, setUploadSubject] = useState("");
  const [uploadGrade, setUploadGrade] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const fileRef = useRef<HTMLInputElement | null>(null);

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const list = await api.listDocuments({
        search: search || undefined,
        file_type: fileTypeFilter || undefined,
      });
      setDocs(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, [search, fileTypeFilter]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        if (uploadSubject) fd.append("subject", uploadSubject);
        if (uploadGrade) fd.append("grade", uploadGrade);
        await api.uploadDocument(fd);
      }
      await fetchDocs();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleRenameSubmit = async (id: string) => {
    if (!renameValue.trim()) return;
    await api.updateDocument(id, { title: renameValue.trim() });
    setRenamingId(null);
    fetchDocs();
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white comic-panel rounded-xl p-5">
        <h1 className="text-2xl font-extrabold text-[#0f0d0a]">{t.navDocuments}</h1>
        <p className="text-sm font-semibold text-[#0f0d0a]/75 mt-1">
          {lang === "ar"
            ? "ارفع وثائقك التعليمية (PDF, DOCX, PPTX, TXT) لاستخدامها كمصادر معرفة في عبقرينو."
            : lang === "fr"
            ? "Importez vos documents pédagogiques pour enrichir les réponses RAG d'Ab9arino."
            : "Upload your teaching files (PDF, DOCX, PPTX, TXT) to power Ab9arino's RAG knowledge base."}
        </p>
      </div>

      {/* Upload Box */}
      <div className="rounded-xl bg-[#f6f1e6] comic-panel p-6 halftone-ink-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#1e40c9] text-white border-[3px] border-[#0f0d0a] flex items-center justify-center shrink-0">
              {uploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0f0d0a]">
                {uploading
                  ? lang === "ar"
                    ? "جاري معالجة وفهرسة الوثيقة..."
                    : "Processing & indexing document..."
                  : t.uploadDocument}
              </h2>
              <p className="text-xs font-bold text-[#0f0d0a]/70 mt-0.5">
                PDF, DOCX, DOC, PPTX, TXT — Max 25 MB (OCR supported)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={uploadSubject}
              onChange={(e) => setUploadSubject(e.target.value)}
              className="text-xs font-bold rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2"
            >
              <option value="">{lang === "ar" ? "المادة (اختياري)" : "Subject (optional)"}</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s[lang]}>
                  {s[lang]}
                </option>
              ))}
            </select>

            <select
              value={uploadGrade}
              onChange={(e) => setUploadGrade(e.target.value)}
              className="text-xs font-bold rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2"
            >
              <option value="">{lang === "ar" ? "المستوى (اختياري)" : "Grade (optional)"}</option>
              {GRADES_TUNISIAN.map((g) => (
                <option key={g.id} value={g[lang]}>
                  {g[lang]}
                </option>
              ))}
            </select>

            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".pdf,.docx,.doc,.pptx,.txt"
              onChange={(e) => handleUpload(e.target.files)}
              className="hidden"
            />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="comic-btn px-4 py-2.5 rounded-xl bg-[#dc341e] text-white text-sm font-extrabold disabled:opacity-50"
            >
              {t.uploadDocument}
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-[#dc341e] text-white border-[3px] border-[#0f0d0a] text-sm font-bold p-3.5 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#0f0d0a] absolute top-3.5 start-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full ps-10 pe-4 py-2.5 rounded-xl bg-white border-[3px] border-[#0f0d0a] text-sm font-bold focus:outline-none"
          />
        </div>
        <select
          value={fileTypeFilter}
          onChange={(e) => setFileTypeFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-white border-[3px] border-[#0f0d0a] text-sm font-bold"
        >
          <option value="">{lang === "ar" ? "جميع الأنواع" : "All types"}</option>
          <option value="pdf">PDF</option>
          <option value="docx">DOCX</option>
          <option value="pptx">PPTX</option>
          <option value="txt">TXT</option>
        </select>
      </div>

      {/* Documents List */}
      <div className="rounded-xl bg-white comic-panel overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm font-bold">Loading...</div>
        ) : docs.length === 0 ? (
          <div className="p-12 text-center text-sm font-bold">{t.noDocuments}</div>
        ) : (
          <div className="divide-y-[3px] divide-[#0f0d0a]">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#f6f1e6] transition"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#ffc900] border-2 border-[#0f0d0a] font-extrabold text-xs uppercase flex items-center justify-center shrink-0">
                    {doc.file_type}
                  </div>
                  <div className="min-w-0 space-y-1">
                    {renamingId === doc.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="px-2.5 py-1 rounded-lg border-2 border-[#0f0d0a] text-sm font-bold"
                        />
                        <button
                          onClick={() => handleRenameSubmit(doc.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#0f0d0a] text-[#ffc900] text-xs font-extrabold"
                        >
                          OK
                        </button>
                        <button onClick={() => setRenamingId(null)} className="px-2 py-1 text-xs font-bold">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <h3 className="text-sm font-extrabold text-[#0f0d0a] truncate">{doc.title}</h3>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#0f0d0a]/70">
                      <span>{formatBytes(doc.file_size)}</span>
                      <span>• {doc.page_count} pages</span>
                      <span>• {doc.chunk_count} chunks</span>
                      {doc.subject && (
                        <span className="px-2 py-0.5 rounded-full bg-[#f6f1e6] border border-[#0f0d0a]">
                          {doc.subject}
                        </span>
                      )}
                      {doc.grade && (
                        <span className="px-2 py-0.5 rounded-full bg-[#f6f1e6] border border-[#0f0d0a]">
                          {doc.grade}
                        </span>
                      )}
                      {doc.status === "indexed" ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Indexed
                        </span>
                      ) : doc.status === "processing" ? (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <Clock className="w-3.5 h-3.5" /> Processing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#dc341e]" title={doc.error_message || ""}>
                          <AlertCircle className="w-3.5 h-3.5" /> Failed
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Link
                    href={`/assistant?docId=${doc.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ffc900] border-2 border-[#0f0d0a] text-xs font-extrabold hover:bg-[#0f0d0a] hover:text-[#ffc900] transition"
                  >
                    <MessageCircleQuestion className="w-3.5 h-3.5" />
                    <span>{t.askAboutDoc}</span>
                  </Link>
                  <button
                    onClick={() => setPreviewDoc(doc)}
                    title={t.preview}
                    className="p-2 rounded-lg border-2 border-[#0f0d0a] bg-white hover:bg-[#f6f1e6]"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setRenamingId(doc.id);
                      setRenameValue(doc.title);
                    }}
                    title={t.rename}
                    className="p-2 rounded-lg border-2 border-[#0f0d0a] bg-white hover:bg-[#f6f1e6]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <a
                    href={api.downloadDocumentUrl(doc.id)}
                    title={t.download}
                    className="p-2 rounded-lg border-2 border-[#0f0d0a] bg-white hover:bg-[#f6f1e6]"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => api.reindexDocument(doc.id).then(fetchDocs)}
                    title={t.reindex}
                    className="p-2 rounded-lg border-2 border-[#0f0d0a] bg-white hover:bg-[#f6f1e6]"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => api.updateDocument(doc.id, { is_favorite: !doc.is_favorite }).then(fetchDocs)}
                    className="p-2 rounded-lg border-2 border-[#0f0d0a] bg-white hover:bg-[#f6f1e6]"
                  >
                    <Star className={`w-4 h-4 ${doc.is_favorite ? "fill-[#dc341e] text-[#dc341e]" : ""}`} />
                  </button>
                  <button
                    onClick={() => api.deleteDocument(doc.id).then(fetchDocs)}
                    title={t.delete}
                    className="p-2 rounded-lg border-2 border-[#0f0d0a] bg-white hover:bg-[#dc341e] hover:text-white"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f0d0a]/60 p-4">
          <div className="bg-white comic-panel rounded-2xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b-[3px] border-[#0f0d0a] bg-[#ffc900]">
              <div className="flex items-center gap-2 font-extrabold text-[#0f0d0a]">
                <FileText className="w-4 h-4" />
                <span>{previewDoc.title}</span>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1 rounded-lg bg-white border-2 border-[#0f0d0a]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto text-sm font-semibold whitespace-pre-wrap leading-relaxed">
              {previewDoc.extracted_preview || "No text preview available."}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
