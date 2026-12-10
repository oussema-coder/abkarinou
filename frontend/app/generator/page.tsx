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
        className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xs h-fit"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
            <FilePlus2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">{t.navGenerator}</h1>
            <p className="text-xs text-slate-500">
              {lang === "ar" ? "صمّم محتوى تعليمي مخصص للتعليم الابتدائي" : "Generate classroom-ready primary school materials"}
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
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
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              {lang === "ar" ? "نوع الوثيقة" : "Document Type"}
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {DOC_TYPES.map((dt) => (
                <option key={dt.id} value={dt.id}>
                  {dt[lang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              {lang === "ar" ? "اللغة" : "Language"}
            </label>
            <select
              value={genLang}
              onChange={(e) => setGenLang(e.target.value as Lang)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              {lang === "ar" ? "المادة" : "Subject"}
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s[genLang]}>
                  {s[genLang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              {lang === "ar" ? "المستوى الدراسي" : "Grade"}
            </label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {GRADES_TUNISIAN.map((g) => (
                <option key={g.id} value={g[genLang]}>
                  {g[genLang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              {lang === "ar" ? "مستوى الصعوبة" : "Difficulty"}
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {DIFFICULTIES.map((df) => (
                <option key={df.id} value={df.id}>
                  {df[lang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              {lang === "ar" ? "عدد التمارين / الأسئلة" : "Number of Exercises"}
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={numExercises}
              onChange={(e) => setNumExercises(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              {lang === "ar" ? "عمر التلاميذ" : "Student Age"}
            </label>
            <input
              type="text"
              value={studentAge}
              onChange={(e) => setStudentAge(e.target.value)}
              placeholder="e.g. 9-10"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              {lang === "ar" ? "المدة الزمنية" : "Duration"}
            </label>
            <input
              type="text"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <input
            type="text"
            value={objectives}
            onChange={(e) => setObjectives(e.target.value)}
            placeholder={lang === "ar" ? "الأهداف التعلمية (اختياري)" : "Learning objectives (optional)"}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={assessment}
            onChange={(e) => setAssessment(e.target.value)}
            placeholder={lang === "ar" ? "معايير التقييم (اختياري)" : "Assessment criteria (optional)"}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder={lang === "ar" ? "تعليمات إضافية (اختياري)" : "Additional instructions (optional)"}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-sm"
          />
        </div>

        {docs.length > 0 && (
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
              {lang === "ar" ? "وثائق مرجعية (RAG - اختياري)" : "Reference Documents (RAG)"}
            </label>
            <div className="max-h-28 overflow-y-auto space-y-1 rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 bg-[#F8FAFC] dark:bg-slate-800">
              {docs.map((d) => (
                <label key={d.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedRefDocs.includes(d.id)}
                    onChange={() =>
                      setSelectedRefDocs((prev) =>
                        prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                      )
                    }
                  />
                  <span className="truncate">{d.title}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={includeAnswerKey}
            onChange={(e) => setIncludeAnswerKey(e.target.checked)}
          />
          <span>{lang === "ar" ? "تضمين الإصلاح النموذجي في صفحة منفصلة" : "Include Answer Key on separate page"}</span>
        </label>

        {errorMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 text-[#EF4444] text-xs p-3">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={generating || !prompt.trim()}
          className="w-full py-3 rounded-xl bg-[#2563EB] text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-50 transition"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{generating ? t.generating : t.generateBtn}</span>
        </button>
      </form>

      {/* Editable Document Workspace */}
      <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-xs min-h-[600px]">
        {!activeDoc ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Sparkles className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === "ar" ? "مساحة تحرير الوثيقة" : "Document Editor Workspace"}
            </h2>
            <p className="text-sm text-slate-500 max-w-md">
              {lang === "ar"
                ? "املأ المعطيات واضغط على إنشاء الوثيقة. يمكنك تعديل النص، نسخه، وتصديره بصيغة PDF أو DOCX."
                : "Fill out the pedagogical options and click Generate. You can edit, save, and export directly to DOCX or PDF."}
            </p>
          </div>
        ) : (
          <>
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setEditorMode("preview")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    editorMode === "preview" ? "bg-[#2563EB] text-white" : "text-slate-600 hover:bg-slate-200/60"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" /> {t.preview}
                </button>
                <button
                  onClick={() => setEditorMode("edit")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    editorMode === "edit" ? "bg-[#2563EB] text-white" : "text-slate-600 hover:bg-slate-200/60"
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> {lang === "ar" ? "تعديل" : "Edit"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={handleSaveEdits}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  <Save className="w-3.5 h-3.5" /> {t.saveChanges}
                </button>
                <button
                  onClick={() => handleGenerate()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={handleDuplicate}
                  title={t.duplicate}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100"
                >
                  {t.duplicate}
                </button>
                <button
                  onClick={async () => {
                    const u = await api.updateGeneratedDocument(activeDoc.id, { is_favorite: !activeDoc.is_favorite });
                    setActiveDoc(u);
                  }}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  <Star className={`w-4 h-4 ${activeDoc.is_favorite ? "fill-amber-400 text-amber-400" : "text-slate-400"}`} />
                </button>
                <a
                  href={api.exportDocxUrl(activeDoc.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700"
                >
                  <Download className="w-3.5 h-3.5" /> DOCX
                </a>
                <a
                  href={api.exportPdfUrl(activeDoc.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EF4444] text-white text-xs font-semibold hover:bg-red-600"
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
                    className="w-full text-lg font-bold rounded-xl border border-slate-200 dark:border-slate-700 p-3 bg-[#F8FAFC] dark:bg-slate-800"
                  />
                  <textarea
                    rows={16}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full font-mono text-sm rounded-xl border border-slate-200 dark:border-slate-700 p-3 bg-[#F8FAFC] dark:bg-slate-800"
                  />
                  {editAnswerKey !== undefined && (
                    <div>
                      <label className="block text-xs font-bold text-[#EF4444] mb-1.5">{t.answerKey}</label>
                      <textarea
                        rows={8}
                        value={editAnswerKey}
                        onChange={(e) => setEditAnswerKey(e.target.value)}
                        className="w-full font-mono text-sm rounded-xl border border-slate-200 dark:border-slate-700 p-3 bg-[#F8FAFC] dark:bg-slate-800"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <MarkdownRenderer content={editContent} />
                  {editAnswerKey && (
                    <div className="mt-8 pt-6 border-t-2 border-dashed border-red-200 dark:border-red-900">
                      <h2 className="text-base font-extrabold text-[#EF4444] mb-3">{t.answerKey}</h2>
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
    <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading...</div>}>
      <GeneratorContent />
    </Suspense>
  );
}
