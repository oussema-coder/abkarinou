"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";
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
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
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
    <div className="min-h-screen flex items-center justify-center bg-[#ffc900] relative overflow-hidden p-4">
      <div className="pointer-events-none fixed top-0 right-0 w-[45%] h-[65%] halftone-red-16 rounded-bl-[64px]" />

      <div className="relative max-w-md w-full rounded-2xl bg-white comic-panel p-8 text-center space-y-6">
        <div className="flex flex-col items-center gap-3">
          <Logo size={64} />
          <span className="inline-block px-3 py-1 rounded-full bg-[#ffc900] border-2 border-[#0f0d0a] text-xs font-extrabold uppercase">
            {t.slogan}
          </span>
          <h1 className="font-display text-2xl uppercase text-[#0f0d0a]">
            {lang === "ar"
              ? "تسجيل الدخول إلى عبقرينو"
              : lang === "fr"
              ? "Connexion à Ab9arino"
              : "SIGN IN TO AB9ARINO"}
          </h1>
          <p className="text-sm font-semibold text-[#0f0d0a]/75">
            {lang === "ar"
              ? "سجّل الدخول بحسابك على Gmail لحفظ وثائقك ومشاريعك ومحادثاتك بشكل خاص وآمن."
              : lang === "fr"
              ? "Connectez-vous avec votre compte Gmail pour accéder à vos documents et projets."
              : "Sign in with your Gmail account to keep your documents, projects, and chats private."}
          </p>
        </div>

        <div className="flex justify-center py-2">
          <div ref={btnRef} />
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#dc341e] text-white border-2 border-[#0f0d0a] text-xs font-bold p-3">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#0f0d0a]/70 pt-3 border-t-2 border-[#0f0d0a]/20">
          <ShieldCheck className="w-4 h-4 text-[#1e40c9]" />
          <span>
            {lang === "ar"
              ? "كل حساب يملك مساحة وثائق ومشاريع مستقلة تماماً."
              : "Each account has its own isolated documents & projects."}
          </span>
        </div>

        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0f0d0a] hover:text-[#dc341e] underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
