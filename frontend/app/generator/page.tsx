"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Sparkles,
  Download,
  Save,
  Copy,
  Check,
  FilePlus2,
  Star,
  Loader2,
  RefreshCw,
  Eye,
  Edit3,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { DIFFICULTIES, DOC_TYPES, GRADES_TUNISIAN, SUBJECTS } from "@/lib/constants";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { DocumentItem, GeneratedDocument, Lang } from "@/types";

function GeneratorContent() {
  const { lang, t } = useApp();
  const searchParams = useSearchParams();
  const initialType = searchParams.get("type") || "lesson";
  const initialId = searchParams.get("id");

  const [genLang, setGenLang] = useState<Lang>(lang);
  const [docType, setDocType] = useState(initialType);
  const [subject, setSubject] = useState(SUBJECTS[0][lang]);
  const [grade, setGrade] = useState(GRADES_TUNISIAN[3][lang]);
  const [difficulty, setDifficulty] = useState("progressive");
  const [numExercises, setNumExercises] = useState(5);
  const [studentAge, setStudentAge] = useState("");
  const [duration, setDuration] = useState("45 min");
  const [objectives, setObjectives] = useState("");
  const [assessment, setAssessment] = useState("");
  const [instructions, setInstructions] = useState("");
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [prompt, setPrompt] = useState("");

  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [selectedRefDocs, setSelectedRefDocs] = useState<string[]>([]);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeDoc, setActiveDoc] = useState<GeneratedDocument | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editAnswerKey, setEditAnswerKey] = useState("");
  const [editorMode, setEditorMode] = useState<"preview" | "edit">("preview");
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setGenLang(lang);
    setSubject(SUBJECTS[0][lang]);
    setGrade(GRADES_TUNISIAN[3][lang]);
  }, [lang]);

  useEffect(() => {
    api.listDocuments({ status: "indexed" }).then(setDocs).catch(() => {});
  }, []);

  useEffect(() => {
    if (initialId) {
      api
        .getGeneratedDocument(initialId)
        .then((d) => {
          setActiveDoc(d);
          setEditTitle(d.title);
          setEditContent(d.content);
          setEditAnswerKey(d.answer_key || "");
        })
        .catch(() => {});
    }
  }, [initialId]);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim() || generating) return;
    setGenerating(true);
    setErrorMsg(null);
    try {
      const result = await api.generateDocument({
        prompt,
        doc_type: docType,
        subject,
        grade,
        language: genLang,
        difficulty,
        num_exercises: numExercises,
        student_age: studentAge || undefined,
        duration: duration || undefined,
        learning_objectives: objectives || undefined,
        assessment_criteria: assessment || undefined,
        additional_instructions: instructions || undefined,
        reference_document_ids: selectedRefDocs,
        include_answer_key: includeAnswerKey,
      });
      setActiveDoc(result);
      setEditTitle(result.title);
      setEditContent(result.content);
      setEditAnswerKey(result.answer_key || "");
      setEditorMode("preview");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!activeDoc) return;
    setSaving(true);
    try {
      const updated = await api.updateGeneratedDocument(activeDoc.id, {
        title: editTitle,
        content: editContent,
        answer_key: editAnswerKey || undefined,
      });
      setActiveDoc(updated);
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async () => {
    if (!activeDoc) return;
    const copy = await api.duplicateGeneratedDocument(activeDoc.id);
    setActiveDoc(copy);
    setEditTitle(copy.title);
    setEditContent(copy.content);
    setEditAnswerKey(copy.answer_key || "");
  };

  const handleCopy = () => {
    const full = editAnswerKey ? `${editContent}\n\n---\n\n${editAnswerKey}` : editContent;
    navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Configuration Form */}
      <form
        onSubmit={handleGenerate}
        className="xl:col-span-5 bg-white comic-panel rounded-xl p-5 space-y-4 h-fit"
      >
        <div className="flex items-center gap-3 pb-3 border-b-[3px] border-[#0f0d0a]">
          <div className="w-10 h-10 rounded-xl bg-[#ffc900] border-2 border-[#0f0d0a] flex items-center justify-center">
            <FilePlus2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#0f0d0a]">{t.navGenerator}</h1>
            <p className="text-xs font-bold text-[#0f0d0a]/70">
              {lang === "ar" ? "صمّم محتوى تعليمي مخصص للتعليم الابتدائي" : "Generate classroom-ready primary school materials"}
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-extrabold mb-1.5">
            {lang === "ar" ? "وصف الوثيقة المطلوبة" : lang === "fr" ? "Description / Consigne" : "Prompt"}
          </label>
          <textarea
            rows={4}
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              genLang === "ar"
                ? "مثال: أنشئ درساً في اللغة العربية لتلاميذ السنة الثالثة ابتدائي حول الفعل والفاعل مع أمثلة مبسطة وتمارين تطبيقية."
                : genLang === "fr"
                ? "Ex: Crée une évaluation de mathématiques pour la 4ème année primaire sur la multiplication..."
                : "Example: Create a mathematics exam for 4th-grade primary students about multiplication and division..."
            }
            className="w-full rounded-xl border-[2.5px] border-[#0f0d0a] bg-[#f6f1e6] p-3 text-sm font-semibold focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-extrabold mb-1">
              {lang === "ar" ? "نوع الوثيقة" : "Document Type"}
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
            >
              {DOC_TYPES.map((dt) => (
                <option key={dt.id} value={dt.id}>
                  {dt[lang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              {lang === "ar" ? "اللغة" : "Language"}
            </label>
            <select
              value={genLang}
              onChange={(e) => setGenLang(e.target.value as Lang)}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
            >
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              {lang === "ar" ? "المادة" : "Subject"}
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s[genLang]}>
                  {s[genLang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              {lang === "ar" ? "المستوى الدراسي" : "Grade"}
            </label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
            >
              {GRADES_TUNISIAN.map((g) => (
                <option key={g.id} value={g[genLang]}>
                  {g[genLang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              {lang === "ar" ? "مستوى الصعوبة" : "Difficulty"}
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
            >
              {DIFFICULTIES.map((df) => (
                <option key={df.id} value={df.id}>
                  {df[lang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              {lang === "ar" ? "عدد التمارين / الأسئلة" : "Number of Exercises"}
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={numExercises}
              onChange={(e) => setNumExercises(Number(e.target.value))}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              {lang === "ar" ? "عمر التلاميذ" : "Student Age"}
            </label>
            <input
              type="text"
              value={studentAge}
              onChange={(e) => setStudentAge(e.target.value)}
              placeholder="e.g. 9-10"
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              {lang === "ar" ? "المدة الزمنية" : "Duration"}
            </label>
            <input
              type="text"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <input
            type="text"
            value={objectives}
            onChange={(e) => setObjectives(e.target.value)}
            placeholder={lang === "ar" ? "الأهداف التعلمية (اختياري)" : "Learning objectives (optional)"}
            className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-semibold"
          />
          <input
            type="text"
            value={assessment}
            onChange={(e) => setAssessment(e.target.value)}
            placeholder={lang === "ar" ? "معايير التقييم (اختياري)" : "Assessment criteria (optional)"}
            className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-semibold"
          />
          <input
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder={lang === "ar" ? "تعليمات إضافية (اختياري)" : "Additional instructions (optional)"}
            className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-semibold"
          />
        </div>

        {docs.length > 0 && (
          <div>
            <label className="block text-xs font-extrabold mb-1.5">
              {lang === "ar" ? "وثائق مرجعية (RAG - اختياري)" : "Reference Documents (RAG)"}
            </label>
            <div className="max-h-28 overflow-y-auto space-y-1 rounded-xl border-2 border-[#0f0d0a] p-2.5 bg-[#f6f1e6]">
              {docs.map((d) => (
                <label key={d.id} className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedRefDocs.includes(d.id)}
                    onChange={() =>
                      setSelectedRefDocs((prev) =>
                        prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                      )
                    }
                    className="w-4 h-4 accent-[#1e40c9]"
                  />
                  <span className="truncate">{d.title}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs font-extrabold cursor-pointer">
          <input
            type="checkbox"
            checked={includeAnswerKey}
            onChange={(e) => setIncludeAnswerKey(e.target.checked)}
            className="w-4 h-4 accent-[#dc341e]"
          />
          <span>{lang === "ar" ? "تضمين الإصلاح النموذجي في صفحة منفصلة" : "Include Answer Key on separate page"}</span>
        </label>

        {errorMsg && (
          <div className="rounded-xl bg-[#dc341e] text-white border-2 border-[#0f0d0a] text-xs font-bold p-3">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={generating || !prompt.trim()}
          className="comic-btn w-full py-3 rounded-xl bg-[#1e40c9] text-white font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{generating ? t.generating : t.generateBtn}</span>
        </button>
      </form>

      {/* Editable Document Workspace */}
      <section className="xl:col-span-7 bg-white comic-panel rounded-xl flex flex-col overflow-hidden min-h-[600px]">
        {!activeDoc ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3 bg-[#f6f1e6] halftone-ink-8">
            <div className="w-14 h-14 rounded-2xl bg-[#ffc900] border-[3px] border-[#0f0d0a] shadow-[4px_4px_0_#0f0d0a] flex items-center justify-center">
              <Sparkles className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-extrabold text-[#0f0d0a]">
              {lang === "ar" ? "مساحة تحرير الوثيقة" : "Document Editor Workspace"}
            </h2>
            <p className="text-sm font-semibold text-[#0f0d0a]/75 max-w-md">
              {lang === "ar"
                ? "املأ المعطيات واضغط على إنشاء الوثيقة. يمكنك تعديل النص، نسخه، وتصديره بصيغة PDF أو DOCX."
                : "Fill out the pedagogical options and click Generate. You can edit, save, and export directly to DOCX or PDF."}
            </p>
          </div>
        ) : (
          <>
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b-[3px] border-[#0f0d0a] bg-[#f6f1e6]">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setEditorMode("preview")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border-2 border-[#0f0d0a] ${
                    editorMode === "preview" ? "bg-[#0f0d0a] text-[#ffc900]" : "bg-white text-[#0f0d0a]"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" /> {t.preview}
                </button>
                <button
                  onClick={() => setEditorMode("edit")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border-2 border-[#0f0d0a] ${
                    editorMode === "edit" ? "bg-[#0f0d0a] text-[#ffc900]" : "bg-white text-[#0f0d0a]"
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> {lang === "ar" ? "تعديل" : "Edit"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={handleSaveEdits}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ffc900] border-2 border-[#0f0d0a] text-xs font-extrabold"
                >
                  <Save className="w-3.5 h-3.5" /> {t.saveChanges}
                </button>
                <button
                  onClick={() => handleGenerate()}
                  className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-white"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleCopy}
                  className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-white"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={handleDuplicate}
                  title={t.duplicate}
                  className="px-2.5 py-1.5 rounded-lg border-2 border-[#0f0d0a] bg-white text-xs font-extrabold"
                >
                  {t.duplicate}
                </button>
                <button
                  onClick={async () => {
                    const u = await api.updateGeneratedDocument(activeDoc.id, { is_favorite: !activeDoc.is_favorite });
                    setActiveDoc(u);
                  }}
                  className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-white"
                >
                  <Star className={`w-4 h-4 ${activeDoc.is_favorite ? "fill-[#dc341e] text-[#dc341e]" : ""}`} />
                </button>
                <a
                  href={api.exportDocxUrl(activeDoc.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1e40c9] text-white border-2 border-[#0f0d0a] text-xs font-extrabold"
                >
                  <Download className="w-3.5 h-3.5" /> DOCX
                </a>
                <a
                  href={api.exportPdfUrl(activeDoc.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#dc341e] text-white border-2 border-[#0f0d0a] text-xs font-extrabold"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </a>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 p-6 overflow-y-auto space-y-6" dir={activeDoc.language === "ar" ? "rtl" : "ltr"}>
              {editorMode === "edit" ? (
                <div className="space-y-4">
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full text-lg font-extrabold rounded-xl border-2 border-[#0f0d0a] p-3 bg-[#f6f1e6]"
                  />
                  <textarea
                    rows={16}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full text-sm rounded-xl border-2 border-[#0f0d0a] p-3 bg-[#f6f1e6]"
                  />
                  {editAnswerKey !== undefined && (
                    <div>
                      <label className="block text-xs font-extrabold text-[#dc341e] mb-1.5">{t.answerKey}</label>
                      <textarea
                        rows={8}
                        value={editAnswerKey}
                        onChange={(e) => setEditAnswerKey(e.target.value)}
                        className="w-full text-sm rounded-xl border-2 border-[#0f0d0a] p-3 bg-[#f6f1e6]"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <MarkdownRenderer content={editContent} />
                  {editAnswerKey && (
                    <div className="mt-8 pt-6 border-t-[3px] border-dashed border-[#dc341e]">
                      <h2 className="text-base font-extrabold text-[#dc341e] mb-3">{t.answerKey}</h2>
                      <MarkdownRenderer content={editAnswerKey} />
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default function GeneratorPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm font-bold">Loading...</div>}>
      <GeneratorContent />
    </Suspense>
  );
}
