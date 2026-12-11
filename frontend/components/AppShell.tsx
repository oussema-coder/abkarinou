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
  Globe,
  LogOut,
  Loader2,
  Shield,
  Crown,
} from "lucide-react";
import { useApp } from "./AppContext";
import { Logo } from "./Logo";
import { GoogleSignInGate } from "./GoogleSignInGate";
import { WhatsAppBubble } from "./WhatsAppBubble";
import { Lang } from "@/types";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    lang,
    setLang,
    t,
    backendOnline,
    user,
    authLoading,
    googleAuthEnabled,
    logout,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Public frameless Pop-Art Landing Page at "/"
  if (pathname === "/") {
    return (
      <>
        {children}
        <WhatsAppBubble />
      </>
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#ffc900]">
        <div className="comic-panel bg-white rounded-xl px-6 py-4 flex items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#dc341e]" />
          <span className="font-display text-sm uppercase">Loading...</span>
        </div>
      </div>
    );
  }

  if (googleAuthEnabled && !user) {
    return <GoogleSignInGate />;
  }

  const navItems = [
    { href: "/dashboard", label: t.navDashboard, icon: LayoutDashboard },
    { href: "/assistant", label: t.navAssistant, icon: Bot },
    { href: "/documents", label: t.navDocuments, icon: FileText },
    { href: "/generator", label: t.navGenerator, icon: FilePlus2 },
    { href: "/projects", label: t.navProjects, icon: FolderKanban },
    { href: "/favorites", label: t.navFavorites, icon: Star },
    { href: "/history", label: t.navHistory, icon: History },
    { href: "/settings", label: t.navSettings, icon: Settings },
    ...(user?.is_admin
      ? [{ href: "/admin", label: lang === "ar" ? "لوحة الإدارة" : "Admin Panel", icon: Shield }]
      : []),
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#f6f1e6] border-e-[3px] border-[#0f0d0a] px-4 py-5">
      <div>
        <Link
          href="/"
          className="flex items-center gap-3 px-2 mb-6"
          onClick={() => setMobileOpen(false)}
        >
          <Logo size={42} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-lg text-[#0f0d0a] tracking-tight">
                {t.brandName}
              </span>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#ffc900] border-2 border-[#0f0d0a] text-[#0f0d0a]">
                {t.brandSub}
              </span>
            </div>
            <p className="text-[11px] font-bold text-[#0f0d0a]/70 truncate">
              {lang === "ar"
                ? "رفيقك الذكي في التعليم"
                : lang === "fr"
                ? "Compagnon pédagogique"
                : "Smart Teaching Companion"}
            </p>
          </div>
        </Link>

        <nav className="space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-extrabold border-[2.5px] border-[#0f0d0a] transition-all ${
                  active
                    ? "bg-[#0f0d0a] text-[#ffc900] shadow-[3px_3px_0_#dc341e]"
                    : "bg-white text-[#0f0d0a] hover:bg-[#ffc900] shadow-[3px_3px_0_#0f0d0a]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t-[3px] border-[#0f0d0a] space-y-3">
        {user && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white border-[2.5px] border-[#0f0d0a]">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.picture ? (
                <img
                  src={user.picture}
                  alt={user.name}
                  className="w-8 h-8 rounded-full border-2 border-[#0f0d0a] object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#dc341e] text-white border-2 border-[#0f0d0a] text-xs font-extrabold flex items-center justify-center shrink-0">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-[#0f0d0a] truncate">{user.name}</span>
                  {user.plan === "premium" && (
                    <Crown className="w-3.5 h-3.5 text-[#dc341e] shrink-0" />
                  )}
                </div>
                <div className="text-[10px] font-semibold text-[#0f0d0a]/65 truncate">
                  {user.email}
                </div>
              </div>
            </div>
            {googleAuthEnabled && (
              <button
                onClick={logout}
                title={lang === "ar" ? "تسجيل الخروج" : "Sign out"}
                className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-[#f6f1e6] text-[#0f0d0a] hover:bg-[#dc341e] hover:text-white transition shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-xs">
            <Globe className="w-3.5 h-3.5" />
            <div className="flex gap-1">
              {(["ar", "fr", "en"] as Lang[]).map((code) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 rounded-md font-extrabold border-2 border-[#0f0d0a] transition ${
                    lang === code ? "bg-[#0f0d0a] text-[#ffc900]" : "bg-white text-[#0f0d0a]"
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <span
            className={`w-3 h-3 rounded-full border-2 border-[#0f0d0a] ${
              backendOnline ? "bg-emerald-500" : "bg-[#dc341e]"
            }`}
            title={backendOnline ? "Backend Online" : "Backend Offline"}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#ffc900] text-[#0f0d0a]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0f0d0a]/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 end-4 p-1.5 rounded-lg bg-white border-2 border-[#0f0d0a]"
            >
              <X className="w-4 h-4" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#ffc900] border-b-[3px] border-[#0f0d0a]">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo size={34} />
            <span className="font-display text-lg text-[#0f0d0a]">{t.brandName}</span>
          </Link>
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-xl bg-white border-[2.5px] border-[#0f0d0a] shadow-[3px_3px_0_#0f0d0a]"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
      <WhatsAppBubble />
    </div>
  );
}
