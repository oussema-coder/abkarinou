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
      num: "01",
      title: t.cardNewLesson,
      desc: t.cardNewLessonDesc,
      href: "/generator?type=lesson",
      icon: BookOpen,
      chipBg: "bg-[#dc341e] text-white",
    },
    {
      num: "02",
      title: t.cardExercises,
      desc: t.cardExercisesDesc,
      href: "/generator?type=exercises",
      icon: ClipboardList,
      chipBg: "bg-[#1e40c9] text-white",
    },
    {
      num: "03",
      title: t.cardExam,
      desc: t.cardExamDesc,
      href: "/generator?type=exam",
      icon: FileCheck2,
      chipBg: "bg-[#0f0d0a] text-[#ffc900]",
    },
    {
      num: "04",
      title: t.cardSummarize,
      desc: t.cardSummarizeDesc,
      href: "/generator?type=summary",
      icon: FileText,
      chipBg: "bg-[#dc341e] text-white",
    },
    {
      num: "05",
      title: t.cardLessonPlan,
      desc: t.cardLessonPlanDesc,
      href: "/generator?type=lesson_plan",
      icon: Layers,
      chipBg: "bg-[#1e40c9] text-white",
    },
    {
      num: "06",
      title: t.cardAskAb9arino,
      desc: t.cardAskAb9arinoDesc,
      href: "/assistant",
      icon: MessageCircleQuestion,
      chipBg: "bg-[#ffc900] text-[#0f0d0a]",
    },
  ];

  const indexedDocs = docs.filter((d) => d.status === "indexed");

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-xl bg-white comic-panel p-6 sm:p-8">
        <div className="pointer-events-none absolute top-0 end-0 w-52 h-40 halftone-red-16 rounded-bl-3xl opacity-70" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ffc900] border-2 border-[#0f0d0a] text-[#0f0d0a] text-xs font-extrabold uppercase tracking-wider -rotate-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.slogan}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-[#0f0d0a]">
              {t.welcomeTitle}
            </h1>
            <p className="text-[#0f0d0a]/80 text-base sm:text-lg font-semibold">
              {t.welcomeSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/documents"
              className="comic-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-[#0f0d0a] font-extrabold text-sm"
            >
              <Upload className="w-4 h-4 text-[#1e40c9]" />
              <span>{t.uploadDocument}</span>
            </Link>
            <Link
              href="/assistant"
              className="comic-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#dc341e] text-white font-extrabold text-sm"
            >
              <MessageCircleQuestion className="w-4 h-4" />
              <span>{t.cardAskAb9arino}</span>
            </Link>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="relative grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t-[3px] border-[#0f0d0a]">
          <div className="rounded-xl bg-[#f6f1e6] border-[3px] border-[#0f0d0a] p-4">
            <div className="text-xs font-extrabold text-[#0f0d0a]/70 uppercase">
              {lang === "ar" ? "مصادر المعرفة المفهرسة" : lang === "fr" ? "Sources indexées" : "Indexed Sources"}
            </div>
            <div className="font-display text-3xl text-[#1e40c9] mt-1">{indexedDocs.length}</div>
          </div>
          <div className="rounded-xl bg-[#f6f1e6] border-[3px] border-[#0f0d0a] p-4">
            <div className="text-xs font-extrabold text-[#0f0d0a]/70 uppercase">
              {lang === "ar" ? "الوثائق المنشأة" : lang === "fr" ? "Documents générés" : "Generated Docs"}
            </div>
            <div className="font-display text-3xl text-[#dc341e] mt-1">{genDocs.length}</div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#0f0d0a] border-[3px] border-[#0f0d0a] p-4">
            <div className="text-xs font-extrabold text-white/80 uppercase">
              {lang === "ar" ? "مجموع المقاطع الدلالية" : lang === "fr" ? "Segments vectoriels" : "Vector Chunks"}
            </div>
            <div className="font-display text-3xl text-[#ffc900] mt-1">
              {indexedDocs.reduce((acc, d) => acc + d.chunk_count, 0)}
            </div>
          </div>
        </div>
      </section>

      {/* Action Cards Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
        {actionCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group relative rounded-xl bg-white comic-btn p-6 flex flex-col justify-between"
            >
              <span
                className={`absolute -top-3.5 -start-2.5 px-2.5 py-0.5 rounded-md border-[3px] border-[#0f0d0a] font-display text-sm -rotate-6 ${card.chipBg}`}
              >
                {card.num}
              </span>
              <div>
                <div className="flex items-center justify-between mb-4 mt-1">
                  <div className="w-11 h-11 rounded-xl bg-[#f6f1e6] border-[3px] border-[#0f0d0a] flex items-center justify-center">
                    <Icon className="w-5 h-5 text-[#0f0d0a]" />
                  </div>
                  <ArrowUpRight className="w-5 h-5 text-[#0f0d0a] group-hover:text-[#dc341e] transition" />
                </div>
                <h2 className="text-base font-extrabold text-[#0f0d0a] mb-1">
                  {card.title}
                </h2>
                <p className="text-sm text-[#0f0d0a]/75 font-medium leading-relaxed">
                  {card.desc}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Recent Documents & Knowledge Sources */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white comic-panel p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b-[3px] border-[#0f0d0a]">
            <h3 className="text-lg font-extrabold text-[#0f0d0a]">{t.quickKnowledge}</h3>
            <Link href="/documents" className="text-xs font-extrabold text-[#1e40c9] underline">
              {lang === "ar" ? "عرض الكل" : lang === "fr" ? "Tout voir" : "View all"}
            </Link>
          </div>

          {loading ? (
            <div className="text-sm py-8 text-center font-bold">...</div>
          ) : docs.length === 0 ? (
            <div className="rounded-xl bg-[#f6f1e6] border-[3px] border-[#0f0d0a] p-6 text-center space-y-3">
              <p className="text-sm font-semibold">{t.noDocuments}</p>
              <Link
                href="/documents"
                className="comic-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e40c9] text-white text-xs font-extrabold"
              >
                <Upload className="w-3.5 h-3.5" />
                {t.uploadDocument}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {docs.slice(0, 5).map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a]"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#ffc900] border-2 border-[#0f0d0a] flex items-center justify-center text-xs font-extrabold uppercase shrink-0">
                      {doc.file_type}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold truncate">{doc.title}</p>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        {doc.status === "indexed" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {doc.chunk_count} chunks
                          </span>
                        ) : doc.status === "processing" ? (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <Clock className="w-3.5 h-3.5" /> Processing
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#dc341e]">
                            <AlertCircle className="w-3.5 h-3.5" /> Failed
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <Link
                    href={`/assistant?docId=${doc.id}`}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-white border-2 border-[#0f0d0a] text-xs font-extrabold hover:bg-[#ffc900]"
                  >
                    {t.askAboutDoc}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white comic-panel p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b-[3px] border-[#0f0d0a]">
            <h3 className="text-lg font-extrabold text-[#0f0d0a]">{t.recentDocuments}</h3>
            <Link href="/generator" className="text-xs font-extrabold text-[#dc341e] underline">
              {lang === "ar" ? "إنشاء جديد" : lang === "fr" ? "Nouveau" : "Create new"}
            </Link>
          </div>

          {loading ? (
            <div className="text-sm py-8 text-center font-bold">...</div>
          ) : genDocs.length === 0 ? (
            <div className="rounded-xl bg-[#f6f1e6] border-[3px] border-[#0f0d0a] p-6 text-center space-y-3">
              <p className="text-sm font-semibold">
                {lang === "ar"
                  ? "لم تقم بإنشاء وثائق بعد. جرّب منشئ الوثائق الآن!"
                  : lang === "fr"
                  ? "Aucun document généré pour le moment."
                  : "No generated documents yet. Try the Document Generator!"}
              </p>
              <Link
                href="/generator"
                className="comic-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#dc341e] text-white text-xs font-extrabold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t.navGenerator}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {genDocs.slice(0, 5).map((g) => (
                <Link
                  key={g.id}
                  href={`/generator?id=${g.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a] hover:bg-[#ffc900]/40 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold truncate">{g.title}</p>
                    <p className="text-xs font-semibold text-[#0f0d0a]/70 truncate">
                      {g.subject} • {g.grade}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-[#ffc900] border-2 border-[#0f0d0a]">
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
