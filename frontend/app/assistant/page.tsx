"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Send,
  Square,
  Plus,
  Paperclip,
  Copy,
  Check,
  RotateCcw,
  BookOpen,
  Trash2,
  Star,
  FileText,
  Sparkles,
  Loader2,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { API_BASE, api, getAuthToken } from "@/lib/api";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { ChatMessage, Conversation, DocumentItem, Lang, SourceCitation } from "@/types";

function AssistantContent() {
  const { lang, t } = useApp();
  const searchParams = useSearchParams();
  const initialDocId = searchParams.get("docId");
  const initialConvId = searchParams.get("convId");

  const [chatLang, setChatLang] = useState<Lang>(lang);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(initialConvId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [useAllDocs, setUseAllDocs] = useState(!initialDocId);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>(initialDocId ? [initialDocId] : []);

  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [streamingSources, setStreamingSources] = useState<SourceCitation[]>([]);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setChatLang(lang);
  }, [lang]);

  const loadData = async () => {
    const [convs, allDocs] = await Promise.all([
      api.listConversations().catch(() => []),
      api.listDocuments().catch(() => []),
    ]);
    setConversations(convs);
    setDocs(allDocs.filter((d) => d.status === "indexed"));
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (activeConvId) {
      api
        .getConversation(activeConvId)
        .then((conv) => {
          setMessages(conv.messages || []);
        })
        .catch(() => {});
    } else {
      setMessages([]);
    }
  }, [activeConvId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  const handleNewConversation = () => {
    setActiveConvId(null);
    setMessages([]);
    setStreamingText("");
    setStreamingSources([]);
    setErrorMsg(null);
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const uploaded = await api.uploadDocument(fd);
      await loadData();
      if (uploaded.status === "indexed") {
        setUseAllDocs(false);
        setSelectedDocIds((prev) => Array.from(new Set([...prev, uploaded.id])));
      } else if (uploaded.error_message) {
        setErrorMsg(uploaded.error_message);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;

    setErrorMsg(null);
    setInput("");
    setStreaming(true);
    setStreamingText("");
    setStreamingSources([]);

    const tempUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      conversation_id: activeConvId || "pending",
      role: "user",
      content: trimmed,
      sources: [],
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/api/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        signal: controller.signal,
        body: JSON.stringify({
          conversation_id: activeConvId,
          message: trimmed,
          language: chatLang,
          use_all_documents: useAllDocs,
          document_ids: useAllDocs ? [] : selectedDocIds,
          top_k: 6,
        }),
      });

      if (!res.ok || !res.body) {
        let errText = `Server error (${res.status})`;
        try {
          const errJson = await res.json();
          if (typeof errJson.detail === "string") {
            errText = errJson.detail;
          } else if (Array.isArray(errJson.detail)) {
            errText = errJson.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(", ") || errText;
          }
        } catch {
          // ignore
        }
        throw new Error(errText);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let resolvedConvId = activeConvId;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const chunk of lines) {
          const dataLine = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine.slice(6));

          if (payload.type === "meta" && payload.conversation_id) {
            resolvedConvId = payload.conversation_id;
            setActiveConvId(payload.conversation_id);
          } else if (payload.type === "sources") {
            setStreamingSources(payload.sources || []);
          } else if (payload.type === "delta") {
            setStreamingText((prev) => prev + payload.text);
          } else if (payload.type === "done" && payload.message) {
            setMessages((prev) => [...prev, payload.message]);
            setStreamingText("");
            setStreamingSources([]);
            loadData();
          } else if (payload.type === "error") {
            setErrorMsg(payload.detail || "Generation error");
          }
        }
      }

      if (resolvedConvId && !activeConvId) {
        setActiveConvId(resolvedConvId);
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setErrorMsg(err instanceof Error ? err.message : "Failed to reach Ab9arino");
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (lastUser) {
      sendPrompt(lastUser.content);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const toggleDocSelection = (id: string) => {
    setUseAllDocs(false);
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5 h-[calc(100vh-8rem)]">
      {/* Left/Start Panel: Conversations & Document Scope */}
      <aside className="w-full lg:w-72 shrink-0 flex flex-col gap-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 overflow-hidden">
        <button
          onClick={handleNewConversation}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#2563EB] text-white font-semibold text-sm hover:bg-blue-700 transition"
        >
          <Plus className="w-4 h-4" />
          <span>{t.newConversation}</span>
        </button>

        {/* Knowledge Scope */}
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3 space-y-2">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>{t.quickKnowledge}</span>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={useAllDocs}
              onChange={(e) => setUseAllDocs(e.target.checked)}
              className="rounded text-[#2563EB]"
            />
            <span>{t.allDocuments} ({docs.length})</span>
          </label>
          {docs.length > 0 && (
            <div className="max-h-32 overflow-y-auto space-y-1 pe-1">
              {docs.map((d) => (
                <label key={d.id} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!useAllDocs && selectedDocIds.includes(d.id)}
                    onChange={() => toggleDocSelection(d.id)}
                    className="rounded text-[#2563EB]"
                  />
                  <span className="truncate">{d.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Conversation History */}
        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => setActiveConvId(c.id)}
              className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition ${
                activeConvId === c.id
                  ? "bg-[#EFF6FF] text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-300"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <span className="truncate">{c.title}</span>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    api.updateConversation(c.id, { is_favorite: !c.is_favorite }).then(loadData);
                  }}
                  className="p-1 hover:text-amber-500"
                >
                  <Star className={`w-3.5 h-3.5 ${c.is_favorite ? "fill-amber-400 text-amber-400" : ""}`} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    api.deleteConversation(c.id).then(() => {
                      if (activeConvId === c.id) handleNewConversation();
                      loadData();
                    });
                  }}
                  className="p-1 hover:text-[#EF4444]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Chat Area */}
      <section className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-[#EFF6FF]/40 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {chatLang === "ar" ? "عبقرينو — المساعد التعليمي" : "Ab9arino — AI Assistant"}
              </h1>
              <p className="text-[11px] text-slate-500">
                {useAllDocs
                  ? `${t.allDocuments} (${docs.length})`
                  : `${t.selectedDocuments} (${selectedDocIds.length})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={chatLang}
              onChange={(e) => setChatLang(e.target.value as Lang)}
              className="text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
            >
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 && !streaming && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <Sparkles className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t.welcomeTitle}</h2>
              <p className="text-sm text-slate-500">
                {chatLang === "ar"
                  ? "اسألني عن دروسك، اطلب تلخيص وثيقة، أو اسأل عن محتوى الملفات التي رفعتها وسأجيبك مع ذكر المراجع."
                  : chatLang === "fr"
                  ? "Posez-moi des questions sur vos documents importés ou demandez de l'aide pour préparer vos cours."
                  : "Ask me about your uploaded documents or get help preparing primary-school lessons and exercises."}
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  msg.role === "user"
                    ? "bg-[#2563EB] text-white"
                    : "bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                }`}
              >
                {msg.role === "user" ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                ) : (
                  <div className="space-y-3">
                    <MarkdownRenderer content={msg.content} />

                    {/* Verified Source Citations */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700 space-y-2">
                        <div className="text-xs font-bold text-[#2563EB] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5" />
                          <span>{t.sourcesTitle}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.sources.map((src, idx) => (
                            <div
                              key={`${src.document_id}-${src.chunk_index}-${idx}`}
                              className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                            >
                              <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
                                <span className="truncate">{src.document_title}</span>
                                {src.page_number && (
                                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] text-[10px]">
                                    p.{src.page_number}
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                                {src.snippet}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Message Actions */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#2563EB]"
                      >
                        {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === msg.id ? t.copied : t.copy}</span>
                      </button>
                      <button
                        onClick={handleRegenerate}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#2563EB]"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{chatLang === "ar" ? "إعادة التوليد" : "Regenerate"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Streaming bubble */}
          {streaming && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl px-4 py-3 text-sm bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 space-y-3">
                {streamingText ? (
                  <MarkdownRenderer content={streamingText} />
                ) : (
                  <div className="flex items-center gap-2 text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                    <span>{chatLang === "ar" ? "عبقرينو يبحث ويكتب..." : "Ab9arino is thinking..."}</span>
                  </div>
                )}
                {streamingSources.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                    {streamingSources.map((s, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB] font-semibold"
                      >
                        {s.document_title} {s.page_number ? `(p.${s.page_number})` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 text-[#EF4444] text-xs p-3">
              {errorMsg}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.doc,.pptx,.txt"
              onChange={handleFileAttach}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title={t.uploadDocument}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] hover:text-[#2563EB] transition shrink-0"
            >
              {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />}
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendPrompt(input);
                }
              }}
              placeholder={t.askPlaceholder}
              className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />

            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="px-4 py-3 rounded-xl bg-[#EF4444] text-white font-semibold text-sm flex items-center gap-1.5 hover:bg-red-600 transition shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>{t.stop}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sendPrompt(input)}
                disabled={!input.trim()}
                className="px-4 py-3 rounded-xl bg-[#2563EB] text-white font-semibold text-sm flex items-center gap-1.5 hover:bg-blue-700 disabled:opacity-50 transition shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>{t.send}</span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading...</div>}>
      <AssistantContent />
    </Suspense>
  );
}
