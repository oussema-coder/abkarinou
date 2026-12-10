"use client";

import React, { useEffect, useRef, useState } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import { useApp } from "./AppContext";
import { Logo } from "./Logo";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (opts: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: Record<string, unknown>
          ) => void;
        };
      };
    };
  }
}

export function GoogleSignInGate() {
  const { lang, t, googleClientId, loginWithGoogle } = useApp();
  const btnRef = useRef<HTMLDivElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!googleClientId) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !btnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (resp) => {
          if (!resp.credential) return;
          try {
            setErrorMsg(null);
            await loginWithGoogle(resp.credential);
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : "Google Sign-In failed");
          }
        },
      });
      btnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(btnRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        width: 300,
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [googleClientId, loginWithGoogle]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-edu-canvas relative overflow-hidden p-4">
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="absolute -top-20 -start-20 w-96 h-96 rounded-full bg-blue-400/20 blur-3xl animate-float-slow" />
        <div className="absolute -bottom-20 -end-20 w-96 h-96 rounded-full bg-red-400/15 blur-3xl animate-float-reverse" />
      </div>
      <div className="max-w-md w-full rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-xl text-center space-y-6 animate-fade-in-up">
        <div className="flex flex-col items-center gap-3">
          <Logo size={64} />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#2563EB] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.slogan}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {lang === "ar" ? "تسجيل الدخول إلى عبقرينو" : lang === "fr" ? "Connexion à Ab9arino" : "Sign in to Ab9arino"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {lang === "ar"
              ? "سجّل الدخول بحسابك على Gmail لحفظ وثائقك ومشاريعك ومحادثاتك بشكل خاص وآمن."
              : lang === "fr"
              ? "Connectez-vous avec votre compte Gmail pour accéder à vos documents et projets personnels."
              : "Sign in with your Gmail account to keep your documents, projects, and chats private."}
          </p>
        </div>

        <div className="flex justify-center py-2">
          <div ref={btnRef} />
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 text-[#EF4444] text-xs p-3">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>
            {lang === "ar"
              ? "كل حساب يملك مساحة وثائق ومشاريع مستقلة تماماً."
              : "Each account has its own isolated documents & projects."}
          </span>
        </div>
      </div>
    </div>
  );
}
