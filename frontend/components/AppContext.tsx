"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { api, getAuthToken, setAuthToken } from "@/lib/api";
import { UI_TEXT } from "@/lib/i18n";
import { AuthUser, Lang, TeacherSettings } from "@/types";

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  dir: "rtl" | "ltr";
  t: Record<string, string>;
  darkMode: boolean;
  setDarkMode: (v: boolean) => void;
  settings: TeacherSettings | null;
  updateSettings: (patch: Partial<TeacherSettings>) => Promise<void>;
  backendOnline: boolean;
  user: AuthUser | null;
  authLoading: boolean;
  googleAuthEnabled: boolean;
  googleClientId: string;
  loginWithGoogle: (credential: string) => Promise<void>;
  logout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");
  const [darkMode, setDarkModeState] = useState(false);
  const [settings, setSettings] = useState<TeacherSettings | null>(null);
  const [backendOnline, setBackendOnline] = useState(true);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [googleClientId, setGoogleClientId] = useState(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""
  );
  const [googleAuthEnabled, setGoogleAuthEnabled] = useState(
    Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID)
  );

  const dir: "rtl" | "ltr" = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const loadTeacherSettings = () => {
    api
      .getSettings()
      .then((s) => {
        setSettings(s);
        setLangState(s.interface_language || "ar");
        setDarkModeState(Boolean(s.dark_mode));
      })
      .catch(() => {
        const savedLang = localStorage.getItem("ab9arino_lang") as Lang | null;
        if (savedLang && (savedLang === "ar" || savedLang === "fr" || savedLang === "en")) {
          setLangState(savedLang);
        }
      });
  };

  useEffect(() => {
    let mounted = true;
    api
      .health()
      .then(() => mounted && setBackendOnline(true))
      .catch(() => mounted && setBackendOnline(false));

    api
      .authConfig()
      .then(async (cfg) => {
        if (!mounted) return;
        setGoogleAuthEnabled(cfg.google_auth_enabled);
        if (cfg.google_client_id) setGoogleClientId(cfg.google_client_id);

        if (!cfg.google_auth_enabled) {
          // Local mode before GOOGLE_CLIENT_ID is configured
          setUser({
            id: "default_teacher",
            email: "local@ab9arino.app",
            name: "المعلم (وضع محلي)",
            picture: "",
          });
          loadTeacherSettings();
          setAuthLoading(false);
          return;
        }

        const existingToken = getAuthToken();
        if (existingToken) {
          try {
            const me = await api.me();
            if (!mounted) return;
            setUser(me);
            loadTeacherSettings();
          } catch {
            setAuthToken(null);
            setUser(null);
          }
        }
        if (mounted) setAuthLoading(false);
      })
      .catch(() => {
        if (mounted) setAuthLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const loginWithGoogle = async (credential: string) => {
    const res = await api.googleLogin(credential);
    setAuthToken(res.access_token);
    setUser(res.user);
    loadTeacherSettings();
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    setSettings(null);
  };

  const setLang = (newLang: Lang) => {
    setLangState(newLang);
    localStorage.setItem("ab9arino_lang", newLang);
    api.updateSettings({ interface_language: newLang }).then(setSettings).catch(() => {});
  };

  const setDarkMode = (v: boolean) => {
    setDarkModeState(v);
    api.updateSettings({ dark_mode: v }).then(setSettings).catch(() => {});
  };

  const updateSettings = async (patch: Partial<TeacherSettings>) => {
    const updated = await api.updateSettings(patch);
    setSettings(updated);
    if (patch.interface_language) setLangState(patch.interface_language);
    if (patch.dark_mode !== undefined) setDarkModeState(patch.dark_mode);
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        dir,
        t: UI_TEXT[lang],
        darkMode,
        setDarkMode,
        settings,
        updateSettings,
        backendOnline,
        user,
        authLoading,
        googleAuthEnabled,
        googleClientId,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
