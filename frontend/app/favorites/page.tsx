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
      <div className="bg-white comic-panel rounded-xl p-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#ffc900] border-2 border-[#0f0d0a] flex items-center justify-center">
          <Star className="w-5 h-5 text-[#dc341e] fill-[#dc341e]" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#0f0d0a]">{t.navFavorites}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl bg-white comic-panel p-5 space-y-3">
          <h2 className="font-extrabold text-sm flex items-center gap-2 text-[#1e40c9] pb-2 border-b-[3px] border-[#0f0d0a]">
            <Sparkles className="w-4 h-4" />
            <span>{lang === "ar" ? "الوثائق المنشأة المفضلة" : "Favorite Generated Docs"}</span>
          </h2>
          {genDocs.length === 0 ? (
            <p className="text-xs font-bold text-[#0f0d0a]/50">—</p>
          ) : (
            genDocs.map((g) => (
              <Link
                key={g.id}
                href={`/generator?id=${g.id}`}
                className="block p-3 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a] hover:bg-[#ffc900] transition"
              >
                <div className="text-sm font-extrabold truncate">{g.title}</div>
                <div className="text-xs font-semibold text-[#0f0d0a]/70">{g.subject} • {g.grade}</div>
              </Link>
            ))
          )}
        </div>

        <div className="rounded-xl bg-white comic-panel p-5 space-y-3">
          <h2 className="font-extrabold text-sm flex items-center gap-2 text-[#dc341e] pb-2 border-b-[3px] border-[#0f0d0a]">
            <FileText className="w-4 h-4" />
            <span>{lang === "ar" ? "مصادر المعرفة المفضلة" : "Favorite Documents"}</span>
          </h2>
          {docs.length === 0 ? (
            <p className="text-xs font-bold text-[#0f0d0a]/50">—</p>
          ) : (
            docs.map((d) => (
              <Link
                key={d.id}
                href={`/assistant?docId=${d.id}`}
                className="block p-3 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a] hover:bg-[#ffc900] transition"
              >
                <div className="text-sm font-extrabold truncate">{d.title}</div>
                <div className="text-xs font-semibold text-[#0f0d0a]/70">{d.file_type.toUpperCase()} • {d.chunk_count} chunks</div>
              </Link>
            ))
          )}
        </div>

        <div className="rounded-xl bg-white comic-panel p-5 space-y-3">
          <h2 className="font-extrabold text-sm flex items-center gap-2 text-[#0f0d0a] pb-2 border-b-[3px] border-[#0f0d0a]">
            <MessageSquare className="w-4 h-4" />
            <span>{lang === "ar" ? "المحادثات المفضلة" : "Favorite Conversations"}</span>
          </h2>
          {convs.length === 0 ? (
            <p className="text-xs font-bold text-[#0f0d0a]/50">—</p>
          ) : (
            convs.map((c) => (
              <Link
                key={c.id}
                href={`/assistant?convId=${c.id}`}
                className="block p-3 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a] hover:bg-[#ffc900] transition"
              >
                <div className="text-sm font-extrabold truncate">{c.title}</div>
                <div className="text-xs font-semibold text-[#0f0d0a]/70">{new Date(c.updated_at).toLocaleDateString()}</div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
