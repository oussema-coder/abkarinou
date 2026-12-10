"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Star, FileText, Sparkles, MessageSquare } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { Conversation, DocumentItem, GeneratedDocument } from "@/types";

export default function FavoritesPage() {
  const { lang, t } = useApp();
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [genDocs, setGenDocs] = useState<GeneratedDocument[]>([]);
  const [convs, setConvs] = useState<Conversation[]>([]);

  useEffect(() => {
    api.listDocuments({ favorite: true }).then(setDocs).catch(() => {});
    api.listGeneratedDocuments({ favorite: true }).then(setGenDocs).catch(() => {});
    api.listConversations({ favorite: true }).then(setConvs).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <Star className="w-6 h-6 text-amber-400 fill-amber-400" />
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{t.navFavorites}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <h2 className="font-bold text-sm flex items-center gap-2 text-[#2563EB]">
            <Sparkles className="w-4 h-4" />
            <span>{lang === "ar" ? "الوثائق المنشأة المفضلة" : "Favorite Generated Docs"}</span>
          </h2>
          {genDocs.length === 0 ? (
            <p className="text-xs text-slate-400">—</p>
          ) : (
            genDocs.map((g) => (
              <Link
                key={g.id}
                href={`/generator?id=${g.id}`}
                className="block p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 hover:bg-[#EFF6FF] transition"
              >
                <div className="text-sm font-bold truncate">{g.title}</div>
                <div className="text-xs text-slate-500">{g.subject} • {g.grade}</div>
              </Link>
            ))
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <h2 className="font-bold text-sm flex items-center gap-2 text-[#2563EB]">
            <FileText className="w-4 h-4" />
            <span>{lang === "ar" ? "مصادر المعرفة المفضلة" : "Favorite Documents"}</span>
          </h2>
          {docs.length === 0 ? (
            <p className="text-xs text-slate-400">—</p>
          ) : (
            docs.map((d) => (
              <Link
                key={d.id}
                href={`/assistant?docId=${d.id}`}
                className="block p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 hover:bg-[#EFF6FF] transition"
              >
                <div className="text-sm font-bold truncate">{d.title}</div>
                <div className="text-xs text-slate-500">{d.file_type.toUpperCase()} • {d.chunk_count} chunks</div>
              </Link>
            ))
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <h2 className="font-bold text-sm flex items-center gap-2 text-[#2563EB]">
            <MessageSquare className="w-4 h-4" />
            <span>{lang === "ar" ? "المحادثات المفضلة" : "Favorite Conversations"}</span>
          </h2>
          {convs.length === 0 ? (
            <p className="text-xs text-slate-400">—</p>
          ) : (
            convs.map((c) => (
              <Link
                key={c.id}
                href={`/assistant?convId=${c.id}`}
                className="block p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 hover:bg-[#EFF6FF] transition"
              >
                <div className="text-sm font-bold truncate">{c.title}</div>
                <div className="text-xs text-slate-500">{new Date(c.updated_at).toLocaleDateString()}</div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
