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
  PhoneCall,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { API_BASE, api, getAuthToken } from "@/lib/api";
import { LiveVoiceModal } from "@/components/LiveVoiceModal";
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
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);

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
      <aside className="w-full lg:w-72 shrink-0 flex flex-col gap-4 bg-white comic-panel rounded-xl p-4 overflow-hidden">
        <button
          onClick={handleNewConversation}
          className="comic-btn w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#dc341e] text-white font-extrabold text-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{t.newConversation}</span>
        </button>

        {/* Knowledge Scope */}
        <div className="border-b-[3px] border-[#0f0d0a] pb-3 space-y-2">
          <div className="text-xs font-extrabold text-[#1e40c9] uppercase tracking-wide flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{t.quickKnowledge}</span>
          </div>
          <label className="flex items-center gap-2 text-xs font-extrabold cursor-pointer">
            <input
              type="checkbox"
              checked={useAllDocs}
              onChange={(e) => setUseAllDocs(e.target.checked)}
              className="w-4 h-4 accent-[#0f0d0a]"
            />
            <span>{t.allDocuments} ({docs.length})</span>
          </label>
          {docs.length > 0 && (
            <div className="max-h-32 overflow-y-auto space-y-1 pe-1">
              {docs.map((d) => (
                <label key={d.id} className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!useAllDocs && selectedDocIds.includes(d.id)}
                    onChange={() => toggleDocSelection(d.id)}
                    className="w-4 h-4 accent-[#1e40c9]"
                  />
                  <span className="truncate">{d.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Conversation History */}
        <div className="flex-1 overflow-y-auto space-y-2">
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => setActiveConvId(c.id)}
              className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-extrabold border-2 border-[#0f0d0a] cursor-pointer transition ${
                activeConvId === c.id
                  ? "bg-[#ffc900] text-[#0f0d0a] shadow-[3px_3px_0_#0f0d0a]"
                  : "bg-[#f6f1e6] text-[#0f0d0a] hover:bg-white"
              }`}
            >
              <span className="truncate">{c.title}</span>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    api.updateConversation(c.id, { is_favorite: !c.is_favorite }).then(loadData);
                  }}
                  className="p-1 hover:text-[#dc341e]"
                >
                  <Star className={`w-3.5 h-3.5 ${c.is_favorite ? "fill-[#dc341e] text-[#dc341e]" : ""}`} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    api.deleteConversation(c.id).then(() => {
                      if (activeConvId === c.id) handleNewConversation();
                      loadData();
                    });
                  }}
                  className="p-1 hover:text-[#dc341e]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Chat Area */}
      <section className="flex-1 flex flex-col bg-white comic-panel rounded-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b-[3px] border-[#0f0d0a] bg-[#f6f1e6] halftone-ink-8">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#1e40c9] text-white border-2 border-[#0f0d0a] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-[#0f0d0a]">
                {chatLang === "ar" ? "عبقرينو — المساعد التعليمي" : "Ab9arino — AI Assistant"}
              </h1>
              <p className="text-[11px] font-bold text-[#0f0d0a]/70">
                {useAllDocs
                  ? `${t.allDocuments} (${docs.length})`
                  : `${t.selectedDocuments} (${selectedDocIds.length})`}
              </p>
            </div>
          </div>

          <select
            value={chatLang}
            onChange={(e) => setChatLang(e.target.value as Lang)}
            className="text-xs font-extrabold rounded-lg border-2 border-[#0f0d0a] bg-white px-2.5 py-1.5"
          >
            <option value="ar">العربية</option>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-white">
          {messages.length === 0 && !streaming && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#ffc900] border-[3px] border-[#0f0d0a] shadow-[4px_4px_0_#0f0d0a] text-[#0f0d0a] flex items-center justify-center">
                <Sparkles className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-extrabold text-[#0f0d0a]">{t.welcomeTitle}</h2>
              <p className="text-sm font-semibold text-[#0f0d0a]/75">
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
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm border-[3px] border-[#0f0d0a] ${
                  msg.role === "user"
                    ? "bg-[#1e40c9] text-white shadow-[4px_4px_0_#0f0d0a]"
                    : "bg-[#f6f1e6] text-[#0f0d0a] shadow-[4px_4px_0_#0f0d0a]"
                }`}
              >
                {msg.role === "user" ? (
                  <p className="whitespace-pre-wrap font-semibold leading-relaxed">{msg.content}</p>
                ) : (
                  <div className="space-y-3">
                    <MarkdownRenderer content={msg.content} />

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-3 border-t-2 border-dashed border-[#0f0d0a]/30 space-y-2">
                        <div className="text-xs font-extrabold text-[#dc341e] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5" />
                          <span>{t.sourcesTitle}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.sources.map((src, idx) => (
                            <div
                              key={`${src.document_id}-${src.chunk_index}-${idx}`}
                              className="p-2.5 rounded-xl bg-white border-2 border-[#0f0d0a] text-xs"
                            >
                              <div className="font-extrabold text-[#0f0d0a] flex items-center justify-between gap-2">
                                <span className="truncate">{src.document_title}</span>
                                {src.page_number && (
                                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#ffc900] border border-[#0f0d0a] text-[10px]">
                                    p.{src.page_number}
                                  </span>
                                )}
                              </div>
                              <p className="text-[#0f0d0a]/75 mt-1 line-clamp-2 font-medium">
                                {src.snippet}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-3 pt-1">
                      <button
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0f0d0a] hover:text-[#1e40c9]"
                      >
                        {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === msg.id ? t.copied : t.copy}</span>
                      </button>
                      <button
                        onClick={handleRegenerate}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0f0d0a] hover:text-[#dc341e]"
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

          {streaming && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl px-4 py-3 text-sm bg-[#f6f1e6] border-[3px] border-[#0f0d0a] shadow-[4px_4px_0_#0f0d0a] space-y-3">
                {streamingText ? (
                  <MarkdownRenderer content={streamingText} />
                ) : (
                  <div className="flex items-center gap-2 font-bold">
                    <Loader2 className="w-4 h-4 animate-spin text-[#dc341e]" />
                    <span>{chatLang === "ar" ? "عبقرينو يبحث ويكتب..." : "Ab9arino is thinking..."}</span>
                  </div>
                )}
                {streamingSources.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t-2 border-dashed border-[#0f0d0a]/30">
                    {streamingSources.map((s, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-[#ffc900] border border-[#0f0d0a] font-extrabold"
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
            <div className="rounded-xl bg-[#dc341e] text-white border-2 border-[#0f0d0a] text-xs font-bold p-3">
              {errorMsg}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t-[3px] border-[#0f0d0a] bg-[#f6f1e6]">
          <div className="flex items-end gap-2.5">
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
              className="comic-btn p-3 rounded-xl bg-white text-[#0f0d0a] shrink-0"
            >
              {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setLiveVoiceOpen(true)}
              title={chatLang === "ar" ? "تحدث مع عبقرينو مباشرة بالصوت" : "Talk Live with Ab9arino"}
              className="comic-btn px-3.5 py-3 rounded-xl bg-[#25D366] text-[#0f0d0a] font-extrabold text-xs flex items-center gap-1.5 shrink-0"
            >
              <PhoneCall className="w-4 h-4" />
              <span className="hidden sm:inline">
                {chatLang === "ar" ? "تحدث مع عبقرينو" : "Talk Live"}
              </span>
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
              className="flex-1 resize-none rounded-xl border-[3px] border-[#0f0d0a] bg-white px-4 py-3 text-sm font-semibold focus:outline-none"
            />

            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="comic-btn px-4 py-3 rounded-xl bg-[#dc341e] text-white font-extrabold text-sm flex items-center gap-1.5 shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>{t.stop}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sendPrompt(input)}
                disabled={!input.trim()}
                className="comic-btn px-5 py-3 rounded-xl bg-[#ffc900] text-[#0f0d0a] font-extrabold text-sm flex items-center gap-1.5 disabled:opacity-50 shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>{t.send}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <LiveVoiceModal
        open={liveVoiceOpen}
        onClose={() => setLiveVoiceOpen(false)}
        language={chatLang}
        useAllDocuments={useAllDocs}
        selectedDocumentIds={selectedDocIds}
      />
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm font-bold">Loading...</div>}>
      <AssistantContent />
    </Suspense>
  );
}
