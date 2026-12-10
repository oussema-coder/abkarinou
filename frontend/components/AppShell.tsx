"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Bot,
  FileText,
  FilePlus2,
  FolderKanban,
  Star,
  History,
  Settings,
  Menu,
  X,
  Moon,
  Sun,
  Globe,
  LogOut,
  Loader2,
} from "lucide-react";
import { useApp } from "./AppContext";
import { Logo } from "./Logo";
import { GoogleSignInGate } from "./GoogleSignInGate";
import { Lang } from "@/types";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    lang,
    setLang,
    t,
    darkMode,
    setDarkMode,
    backendOnline,
    user,
    authLoading,
    googleAuthEnabled,
    logout,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-slate-950">
        <Loader2 className="w-8 h-8 animate-spin text-[#2563EB]" />
      </div>
    );
  }

  if (googleAuthEnabled && !user) {
    return <GoogleSignInGate />;
  }

  const navItems = [
    { href: "/", label: t.navDashboard, icon: LayoutDashboard },
    { href: "/assistant", label: t.navAssistant, icon: Bot },
    { href: "/documents", label: t.navDocuments, icon: FileText },
    { href: "/generator", label: t.navGenerator, icon: FilePlus2 },
    { href: "/projects", label: t.navProjects, icon: FolderKanban },
    { href: "/favorites", label: t.navFavorites, icon: Star },
    { href: "/history", label: t.navHistory, icon: History },
    { href: "/settings", label: t.navSettings, icon: Settings },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-e border-slate-200/80 dark:border-slate-800 px-4 py-5">
      <div>
        <Link href="/" className="flex items-center gap-3 px-2 mb-6" onClick={() => setMobileOpen(false)}>
          <Logo size={42} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-extrabold text-[#2563EB] dark:text-blue-400 tracking-tight">
                {t.brandName}
              </span>
              <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB] dark:bg-blue-950 dark:text-blue-300">
                {t.brandSub}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {lang === "ar" ? "رفيقك الذكي في التعليم" : lang === "fr" ? "Compagnon pédagogique" : "Smart Teaching Companion"}
            </p>
          </div>
        </Link>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  active
                    ? "bg-[#2563EB] text-white shadow-md shadow-blue-600/25 translate-x-0"
                    : "text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 hover:text-[#2563EB]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
        {user && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#EFF6FF]/70 dark:bg-slate-800/80">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.picture ? (
                <img src={user.picture} alt={user.name} className="w-8 h-8 rounded-full object-cover shrink-0" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{user.name}</div>
                <div className="text-[10px] text-slate-500 truncate">{user.email}</div>
              </div>
            </div>
            {googleAuthEnabled && (
              <button
                onClick={logout}
                title={lang === "ar" ? "تسجيل الخروج" : "Sign out"}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#EF4444] hover:bg-red-50 transition shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Globe className="w-3.5 h-3.5" />
            <div className="flex gap-1">
              {(["ar", "fr", "en"] as Lang[]).map((code) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 rounded-md font-semibold transition ${
                    lang === code
                      ? "bg-[#2563EB] text-white"
                      : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => setDarkMode(!darkMode)}
            aria-label="Toggle theme"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 text-xs">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              backendOnline ? "bg-emerald-500" : "bg-[#EF4444]"
            }`}
          />
          <span className="text-slate-600 dark:text-slate-300 truncate">
            {backendOnline
              ? lang === "ar"
                ? "النظام جاهز (Gemini RAG)"
                : lang === "fr"
                ? "Système prêt (Gemini RAG)"
                : "System Ready (Gemini RAG)"
              : lang === "ar"
              ? "الخادم غير متصل"
              : "Backend Offline"}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex relative bg-edu-canvas overflow-x-hidden">
      {/* Decorative Animated Pastel Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="absolute -top-24 -start-24 w-96 h-96 rounded-full bg-blue-400/15 dark:bg-blue-600/15 blur-3xl animate-float-slow" />
        <div className="absolute top-1/3 -end-20 w-80 h-80 rounded-full bg-red-400/12 dark:bg-red-600/10 blur-3xl animate-float-reverse" />
        <div className="absolute -bottom-24 start-1/3 w-96 h-96 rounded-full bg-emerald-400/10 dark:bg-emerald-600/10 blur-3xl animate-float-slow" />
      </div>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 end-4 p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Logo size={34} />
            <span className="font-extrabold text-[#2563EB]">{t.brandName}</span>
          </div>
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-xl bg-[#EFF6FF] text-[#2563EB] dark:bg-slate-800"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
