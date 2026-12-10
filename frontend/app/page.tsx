"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ClipboardList,
  FileCheck2,
  FileText,
  Sparkles,
  MessageCircleQuestion,
  Upload,
  ArrowUpRight,
  Layers,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { DocumentItem, GeneratedDocument } from "@/types";

export default function DashboardPage() {
  const { lang, t } = useApp();
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [genDocs, setGenDocs] = useState<GeneratedDocument[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.listDocuments().catch(() => []),
      api.listGeneratedDocuments().catch(() => []),
    ]).then(([d, g]) => {
      setDocs(d);
      setGenDocs(g);
      setLoading(false);
    });
  }, []);

  const actionCards = [
    {
      title: t.cardNewLesson,
      desc: t.cardNewLessonDesc,
      href: "/generator?type=lesson",
      icon: BookOpen,
      accent: "bg-[#EFF6FF] text-[#2563EB]",
    },
    {
      title: t.cardExercises,
      desc: t.cardExercisesDesc,
      href: "/generator?type=exercises",
      icon: ClipboardList,
      accent: "bg-red-50 text-[#EF4444]",
    },
    {
      title: t.cardExam,
      desc: t.cardExamDesc,
      href: "/generator?type=exam",
      icon: FileCheck2,
      accent: "bg-[#EFF6FF] text-[#2563EB]",
    },
    {
      title: t.cardSummarize,
      desc: t.cardSummarizeDesc,
      href: "/generator?type=summary",
      icon: FileText,
      accent: "bg-red-50 text-[#EF4444]",
    },
    {
      title: t.cardLessonPlan,
      desc: t.cardLessonPlanDesc,
      href: "/generator?type=lesson_plan",
      icon: Layers,
      accent: "bg-[#EFF6FF] text-[#2563EB]",
    },
    {
      title: t.cardAskAb9arino,
      desc: t.cardAskAb9arinoDesc,
      href: "/assistant",
      icon: MessageCircleQuestion,
      accent: "bg-red-50 text-[#EF4444]",
    },
  ];

  const indexedDocs = docs.filter((d) => d.status === "indexed");

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-blue-100 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="pointer-events-none absolute -top-12 -end-12 w-48 h-48 rounded-full bg-blue-500/10 blur-2xl animate-float-slow" />
        <div className="pointer-events-none absolute -bottom-12 start-12 w-40 h-40 rounded-full bg-red-500/10 blur-2xl animate-float-reverse" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-950 text-[#2563EB] dark:text-blue-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.slogan}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {t.welcomeTitle}
            </h1>
            <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg">
              {t.welcomeSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/documents"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm hover:bg-slate-50 transition"
            >
              <Upload className="w-4 h-4 text-[#2563EB]" />
              <span>{t.uploadDocument}</span>
            </Link>
            <Link
              href="/assistant"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white font-semibold text-sm shadow-sm hover:bg-blue-700 transition"
            >
              <MessageCircleQuestion className="w-4 h-4" />
              <span>{t.cardAskAb9arino}</span>
            </Link>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-2xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 p-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {lang === "ar" ? "مصادر المعرفة المفهرسة" : lang === "fr" ? "Sources indexées" : "Indexed Knowledge Sources"}
            </div>
            <div className="text-2xl font-extrabold text-[#2563EB] mt-1">{indexedDocs.length}</div>
          </div>
          <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 p-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {lang === "ar" ? "الوثائق المنشأة" : lang === "fr" ? "Documents générés" : "Generated Documents"}
            </div>
            <div className="text-2xl font-extrabold text-[#EF4444] mt-1">{genDocs.length}</div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 p-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {lang === "ar" ? "مجموع المقاطع الدلالية" : lang === "fr" ? "Segments vectoriels" : "Indexed Vector Chunks"}
            </div>
            <div className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-1">
              {indexedDocs.reduce((acc, d) => acc + d.chunk_count, 0)}
            </div>
          </div>
        </div>
      </section>

      {/* Action Cards Grid */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {actionCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="group relative overflow-hidden rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs hover:shadow-lg hover:-translate-y-1 hover:border-[#2563EB]/40 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${card.accent}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#2563EB] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
                    {card.title}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent Documents & Knowledge Sources */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Uploaded Knowledge Sources */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t.quickKnowledge}</h3>
            <Link href="/documents" className="text-xs font-semibold text-[#2563EB] hover:underline">
              {lang === "ar" ? "عرض الكل" : lang === "fr" ? "Tout voir" : "View all"}
            </Link>
          </div>

          {loading ? (
            <div className="text-sm text-slate-400 py-8 text-center">...</div>
          ) : docs.length === 0 ? (
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/50 p-6 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.noDocuments}</p>
              <Link
                href="/documents"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                {t.uploadDocument}
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {docs.slice(0, 5).map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 hover:bg-[#EFF6FF]/60 transition"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-bold uppercase text-[#2563EB] shrink-0">
                      {doc.file_type}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {doc.title}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        {doc.status === "indexed" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600">
                            <CheckCircle2 className="w-3 h-3" /> {doc.chunk_count} chunks
                          </span>
                        ) : doc.status === "processing" ? (
                          <span className="inline-flex items-center gap-1 text-amber-600">
                            <Clock className="w-3 h-3" /> Processing
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#EF4444]">
                            <AlertCircle className="w-3 h-3" /> Failed
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <Link
                    href={`/assistant?docId=${doc.id}`}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                  >
                    {t.askAboutDoc}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Generated Documents */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t.recentDocuments}</h3>
            <Link href="/generator" className="text-xs font-semibold text-[#2563EB] hover:underline">
              {lang === "ar" ? "إنشاء جديد" : lang === "fr" ? "Nouveau" : "Create new"}
            </Link>
          </div>

          {loading ? (
            <div className="text-sm text-slate-400 py-8 text-center">...</div>
          ) : genDocs.length === 0 ? (
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/50 p-6 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === "ar"
                  ? "لم تقم بإنشاء وثائق بعد. جرّب منشئ الوثائق الآن!"
                  : lang === "fr"
                  ? "Aucun document généré pour le moment."
                  : "No generated documents yet. Try the Document Generator!"}
              </p>
              <Link
                href="/generator"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EF4444] text-white text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t.navGenerator}
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {genDocs.slice(0, 5).map((g) => (
                <Link
                  key={g.id}
                  href={`/generator?id=${g.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 hover:bg-[#EFF6FF]/60 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {g.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {g.subject} • {g.grade}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#2563EB]">
                    {g.doc_type}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
