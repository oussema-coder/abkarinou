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
      <div className="bg-white comic-panel rounded-xl p-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#1e40c9] text-white border-2 border-[#0f0d0a] flex items-center justify-center">
          <History className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#0f0d0a]">{t.navHistory}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white comic-panel p-5 space-y-3">
          <h2 className="font-extrabold text-base flex items-center gap-2 pb-2 border-b-[3px] border-[#0f0d0a]">
            <MessageSquare className="w-4 h-4 text-[#1e40c9]" />
            <span>{lang === "ar" ? "سجل المحادثات" : "Conversation History"}</span>
          </h2>
          {convs.length === 0 ? (
            <p className="text-sm font-bold text-[#0f0d0a]/50 py-4">—</p>
          ) : (
            convs.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a]"
              >
                <Link href={`/assistant?convId=${c.id}`} className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold truncate hover:text-[#1e40c9]">{c.title}</div>
                  <div className="text-xs font-semibold text-[#0f0d0a]/70">{new Date(c.updated_at).toLocaleString()}</div>
                </Link>
                <button
                  onClick={() => api.deleteConversation(c.id).then(load)}
                  className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-white hover:bg-[#dc341e] hover:text-white"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl bg-white comic-panel p-5 space-y-3">
          <h2 className="font-extrabold text-base flex items-center gap-2 pb-2 border-b-[3px] border-[#0f0d0a]">
            <FileText className="w-4 h-4 text-[#dc341e]" />
            <span>{lang === "ar" ? "الوثائق المنشأة" : "Generated Documents"}</span>
          </h2>
          {genDocs.length === 0 ? (
            <p className="text-sm font-bold text-[#0f0d0a]/50 py-4">—</p>
          ) : (
            genDocs.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a]"
              >
                <Link href={`/generator?id=${g.id}`} className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold truncate hover:text-[#1e40c9]">{g.title}</div>
                  <div className="text-xs font-semibold text-[#0f0d0a]/70">{g.subject} • {g.grade}</div>
                </Link>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={api.exportPdfUrl(g.id)}
                    className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-[#ffc900]"
                    title="PDF"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => api.deleteGeneratedDocument(g.id).then(load)}
                    className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-white hover:bg-[#dc341e] hover:text-white"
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
