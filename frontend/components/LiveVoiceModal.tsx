"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Volume2, X, Loader2, Sparkles } from "lucide-react";
import { API_BASE, getAuthToken } from "@/lib/api";
import { Lang } from "@/types";

interface LiveVoiceModalProps {
  open: boolean;
  onClose: () => void;
  language: Lang;
  useAllDocuments: boolean;
  selectedDocumentIds: string[];
}

interface TranscriptLine {
  role: "user" | "assistant";
  text: string;
}

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Int16Array {
  if (inputSampleRate === 16000) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputSampleRate / 16000;
  const newLength = Math.floor(input.length / ratio);
  const out = new Int16Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const idx = Math.floor(i * ratio);
    const s = Math.max(-1, Math.min(1, input[idx]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export function LiveVoiceModal({
  open,
  onClose,
  language,
  useAllDocuments,
  selectedDocumentIds,
}: LiveVoiceModalProps) {
  const [status, setStatus] = useState<"connecting" | "listening" | "speaking" | "error">("connecting");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [dailyLimitSec, setDailyLimitSec] = useState<number | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptLine[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const playCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const mutedRef = useRef<boolean>(false);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const cleanup = () => {
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: "end" }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (captureCtxRef.current) {
      captureCtxRef.current.close().catch(() => {});
      captureCtxRef.current = null;
    }
    if (playCtxRef.current) {
      playCtxRef.current.close().catch(() => {});
      playCtxRef.current = null;
    }
    nextPlayTimeRef.current = 0;
  };

  useEffect(() => {
    if (!open) {
      cleanup();
      return;
    }

    setStatus("connecting");
    setErrorMsg(null);
    setElapsedSec(0);
    setTranscripts([]);

    let timer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    const startSession = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;

        const wsBase = API_BASE.replace(/^http:/, "ws:").replace(/^https:/, "wss:");
        const token = getAuthToken() || "";
        const params = new URLSearchParams({
          token,
          language,
          use_all_documents: String(useAllDocuments),
          document_ids: selectedDocumentIds.join(","),
        });
        const ws = new WebSocket(`${wsBase}/api/chat/live-voice?${params.toString()}`);
        ws.binaryType = "arraybuffer";
        wsRef.current = ws;

        const playCtx = new AudioContext({ sampleRate: 24000 });
        playCtxRef.current = playCtx;
        nextPlayTimeRef.current = playCtx.currentTime;

        const captureCtx = new AudioContext();
        captureCtxRef.current = captureCtx;
        const source = captureCtx.createMediaStreamSource(stream);
        const processor = captureCtx.createScriptProcessor(4096, 1, 1);

        processor.onaudioprocess = (ev) => {
          if (mutedRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
            return;
          }
          const floatData = ev.inputBuffer.getChannelData(0);
          const pcm16 = downsampleTo16k(floatData, captureCtx.sampleRate);
          wsRef.current.send(pcm16.buffer);
        };
        source.connect(processor);
        processor.connect(captureCtx.destination);

        ws.onmessage = (event) => {
          if (typeof event.data === "string") {
            try {
              const msg = JSON.parse(event.data);
              if (msg.type === "ready") {
                setStatus("listening");
                setRemainingSec(msg.remaining_seconds);
                setDailyLimitSec(msg.daily_limit_seconds);
                timer = setInterval(() => {
                  setElapsedSec((prev) => prev + 1);
                  setRemainingSec((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
                }, 1000);
              } else if (msg.type === "quota") {
                setRemainingSec(msg.remaining_seconds);
              } else if (msg.type === "quota_exceeded" || msg.type === "error") {
                setStatus("error");
                setErrorMsg(msg.detail || "حدث خطأ في الاتصال الصوتي");
                cleanup();
              } else if (msg.type === "interrupted") {
                nextPlayTimeRef.current = playCtx.currentTime;
                setStatus("listening");
              } else if (msg.type === "turn_complete") {
                setStatus("listening");
              } else if (msg.type === "user_transcript" && msg.text) {
                setTranscripts((prev) => {
                  const last = prev[prev.length - 1];
                  if (last && last.role === "user") {
                    return [...prev.slice(0, -1), { role: "user", text: last.text + msg.text }];
                  }
                  return [...prev, { role: "user", text: msg.text }];
                });
              } else if (msg.type === "assistant_transcript" && msg.text) {
                setStatus("speaking");
                setTranscripts((prev) => {
                  const last = prev[prev.length - 1];
                  if (last && last.role === "assistant") {
                    return [...prev.slice(0, -1), { role: "assistant", text: last.text + msg.text }];
                  }
                  return [...prev, { role: "assistant", text: msg.text }];
                });
              }
            } catch {
              // ignore
            }
          } else if (event.data instanceof ArrayBuffer) {
            setStatus("speaking");
            const pcm16 = new Int16Array(event.data);
            const float32 = new Float32Array(pcm16.length);
            for (let i = 0; i < pcm16.length; i++) {
              float32[i] = pcm16[i] / 32768.0;
            }
            const buf = playCtx.createBuffer(1, float32.length, 24000);
            buf.getChannelData(0).set(float32);
            const srcNode = playCtx.createBufferSource();
            srcNode.buffer = buf;
            srcNode.connect(playCtx.destination);
            const startAt = Math.max(playCtx.currentTime, nextPlayTimeRef.current);
            srcNode.start(startAt);
            nextPlayTimeRef.current = startAt + buf.duration;
          }
        };

        ws.onerror = () => {
          if (!cancelled) {
            setStatus("error");
            setErrorMsg("تعذر الاتصال بخدمة الصوت المباشر.");
          }
        };

        ws.onclose = () => {
          if (timer) clearInterval(timer);
        };
      } catch (err) {
        setStatus("error");
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "يرجى السماح باستخدام الميكروفون للتحدث مع عبقرينو."
        );
      }
    };

    startSession();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      cleanup();
    };
  }, [open, language, useAllDocuments, selectedDocumentIds]);

  if (!open) return null;

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f0d0a]/70 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white comic-panel overflow-hidden">
        {/* Header */}
        <div className="bg-[#ffc900] border-b-[3px] border-[#0f0d0a] px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0f0d0a] text-[#ffc900] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#0f0d0a]">
                {language === "ar" ? "تحدث مع عبقرينو مباشرة" : "Talk Live with Ab9arino"}
              </h3>
              <p className="text-[11px] font-bold text-[#0f0d0a]/75">
                Gemini Live API • {language === "ar" ? "الوضع التربوي التفاعلي" : "Interactive Pedagogical Voice"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              cleanup();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-white border-2 border-[#0f0d0a]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 bg-[#f6f1e6]">
          {/* Timer & Remaining Quota */}
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-white border-2 border-[#0f0d0a] text-xs font-extrabold">
            <span>المدة الحالية: {formatTime(elapsedSec)}</span>
            {remainingSec !== null && dailyLimitSec !== null && (
              <span className="text-[#1e40c9]">
                المتبقي اليوم: {formatTime(remainingSec)} / {Math.floor(dailyLimitSec / 60)} د
              </span>
            )}
          </div>

          {/* Animated Status */}
          <div className="flex flex-col items-center justify-center py-5 space-y-3">
            <div
              className={`w-24 h-24 rounded-full border-[4px] border-[#0f0d0a] flex items-center justify-center shadow-[5px_5px_0_#0f0d0a] transition-all ${
                status === "speaking"
                  ? "bg-[#1e40c9] text-white scale-105"
                  : status === "listening"
                  ? "bg-[#25D366] text-[#0f0d0a]"
                  : status === "error"
                  ? "bg-[#dc341e] text-white"
                  : "bg-[#ffc900] text-[#0f0d0a]"
              }`}
            >
              {status === "connecting" ? (
                <Loader2 className="w-10 h-10 animate-spin" />
              ) : status === "speaking" ? (
                <Volume2 className="w-10 h-10 animate-pulse" />
              ) : (
                <Mic className="w-10 h-10" />
              )}
            </div>
            <div className="text-sm font-extrabold text-[#0f0d0a]">
              {status === "connecting" && (language === "ar" ? "جاري الاتصال بالصوت المباشر..." : "Connecting...")}
              {status === "listening" &&
                (muted
                  ? language === "ar"
                    ? "الميكروفون مكتوم"
                    : "Microphone muted"
                  : language === "ar"
                  ? "أستمع إليك الآن... تفضل بالتحدث"
                  : "Listening... speak naturally")}
              {status === "speaking" && (language === "ar" ? "عبقرينو يتحدث..." : "Ab9arino is speaking...")}
              {status === "error" && (language === "ar" ? "توقفت الجلسة الصوتية" : "Voice session ended")}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#dc341e] text-white border-2 border-[#0f0d0a] text-xs font-extrabold text-center">
              {errorMsg}
            </div>
          )}

          {/* Live Transcripts */}
          {transcripts.length > 0 && (
            <div className="max-h-40 overflow-y-auto space-y-2 p-3 rounded-xl bg-white border-2 border-[#0f0d0a] text-xs">
              {transcripts.map((line, i) => (
                <div
                  key={i}
                  className={`p-2 rounded-lg font-semibold ${
                    line.role === "user" ? "bg-[#ffc900]/35 text-right" : "bg-[#f6f1e6] text-right"
                  }`}
                >
                  <span className="font-extrabold">
                    {line.role === "user" ? "أنت: " : "عبقرينو: "}
                  </span>
                  {line.text}
                </div>
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className={`comic-btn px-5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 ${
                muted ? "bg-[#ffc900] text-[#0f0d0a]" : "bg-white text-[#0f0d0a]"
              }`}
            >
              {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{muted ? "إلغاء الكتم" : "كتم الميكروفون"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                cleanup();
                onClose();
              }}
              className="comic-btn px-5 py-2.5 rounded-xl bg-[#dc341e] text-white text-xs font-extrabold flex items-center gap-2"
            >
              <PhoneOff className="w-4 h-4" />
              <span>إنهاء المكالمة</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
