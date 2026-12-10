"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { History, MessageSquare, FileText, Trash2, Download } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { Conversation, GeneratedDocument } from "@/types";

export default function HistoryPage() {
  const { lang, t } = useApp();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [genDocs, setGenDocs] = useState<GeneratedDocument[]>([]);

  const load = () => {
    api.listConversations().then(setConvs).catch(() => {});
    api.listGeneratedDocuments().then(setGenDocs).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <History className="w-6 h-6 text-[#2563EB]" />
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{t.navHistory}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#2563EB]" />
            <span>{lang === "ar" ? "سجل المحادثات" : "Conversation History"}</span>
          </h2>
          {convs.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">—</p>
          ) : (
            convs.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800"
              >
                <Link href={`/assistant?convId=${c.id}`} className="min-w-0 flex-1">
                  <div className="text-sm font-bold truncate hover:text-[#2563EB]">{c.title}</div>
                  <div className="text-xs text-slate-500">{new Date(c.updated_at).toLocaleString()}</div>
                </Link>
                <button
                  onClick={() => api.deleteConversation(c.id).then(load)}
                  className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#EF4444]" />
            <span>{lang === "ar" ? "الوثائق المنشأة" : "Generated Documents"}</span>
          </h2>
          {genDocs.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">—</p>
          ) : (
            genDocs.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800"
              >
                <Link href={`/generator?id=${g.id}`} className="min-w-0 flex-1">
                  <div className="text-sm font-bold truncate hover:text-[#2563EB]">{g.title}</div>
                  <div className="text-xs text-slate-500">{g.subject} • {g.grade}</div>
                </Link>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a href={api.exportPdfUrl(g.id)} className="p-1.5 text-[#EF4444]" title="PDF">
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => api.deleteGeneratedDocument(g.id).then(load)}
                    className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
