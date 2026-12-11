"use client";

import React, { useEffect, useState } from "react";
import { Settings as SettingsIcon, Check, Crown, Ticket } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { GRADES_TUNISIAN, SUBJECTS } from "@/lib/constants";
import { BillingStatus, Lang } from "@/types";

export default function SettingsPage() {
  const { lang, t, settings, updateSettings } = useApp();
  const [models, setModels] = useState<string[]>([]);
  const [preferredModel, setPreferredModel] = useState(settings?.preferred_model || "gemini-3.5-flash");
  const [defaultGrade, setDefaultGrade] = useState(settings?.default_grade || GRADES_TUNISIAN[3][lang]);
  const [defaultSubject, setDefaultSubject] = useState(settings?.default_subject || SUBJECTS[0][lang]);
  const [saved, setSaved] = useState(false);

  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [redeemMsg, setRedeemMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  const loadBilling = () => {
    api.billingStatus().then(setBilling).catch(() => {});
  };

  useEffect(() => {
    loadBilling();
    api
      .models()
      .then((res) => {
        if (res.models.length > 0) setModels(res.models);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (settings) {
      setPreferredModel(settings.preferred_model);
      setDefaultGrade(settings.default_grade);
      setDefaultSubject(settings.default_subject);
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      preferred_model: preferredModel,
      default_grade: defaultGrade,
      default_subject: defaultSubject,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    if (cleaned.length !== 10) {
      setRedeemMsg({ ok: false, text: "يجب أن يتكون الكود من 10 أحرف/أرقام." });
      return;
    }
    setRedeeming(true);
    setRedeemMsg(null);
    try {
      const res = await api.redeemCode(cleaned);
      setRedeemMsg({
        ok: true,
        text: `تم تفعيل "${res.offer_label}" لمدة ${res.duration_days} يوماً بنجاح!`,
      });
      setPromoInput("");
      loadBilling();
    } catch (err) {
      setRedeemMsg({ ok: false, text: err instanceof Error ? err.message : "فشل التفعيل" });
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white comic-panel rounded-xl p-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#ffc900] border-2 border-[#0f0d0a] flex items-center justify-center">
          <SettingsIcon className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#0f0d0a]">{t.navSettings}</h1>
      </div>

      {/* Subscription & Promo Code Card */}
      {billing && (
        <div className="rounded-xl bg-white comic-panel p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-[3px] border-[#0f0d0a]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#ffc900] border-2 border-[#0f0d0a] flex items-center justify-center">
                <Crown className="w-5 h-5 text-[#dc341e]" />
              </div>
              <div>
                <h2 className="text-base font-extrabold">
                  {lang === "ar" ? "خطتك الحالية وحدود الاستخدام" : "Your Plan & Usage Limits"}
                </h2>
                <p className="text-xs font-bold text-[#0f0d0a]/70">
                  {billing.plan === "premium" && billing.premium_expires_at
                    ? `ينتهي في: ${new Date(billing.premium_expires_at).toLocaleDateString()}`
                    : lang === "ar"
                    ? "تواصل عبر واتساب للحصول على كود التفعيل المميز"
                    : "Contact us via WhatsApp to get a Premium activation code"}
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full border-2 border-[#0f0d0a] text-xs font-extrabold uppercase ${
                billing.plan === "premium" ? "bg-[#ffc900] text-[#0f0d0a]" : "bg-[#f6f1e6] text-[#0f0d0a]"
              }`}
            >
              {billing.plan === "premium" ? "PREMIUM • مميز" : "FREE • مجاني"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a]">
              <div className="text-xs font-bold text-[#0f0d0a]/70">
                {lang === "ar" ? "رصيد الذكاء اليوم (حسب التوكنز)" : "AI Credits Today (Token-Based)"}
              </div>
              <div className="font-display text-xl text-[#1e40c9] mt-1">
                {billing.credits_used_today} / {billing.daily_credit_limit}
              </div>
              <div className="text-[10px] font-bold text-[#0f0d0a]/60 mt-0.5">
                {billing.tokens_today.toLocaleString()} tokens
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a]">
              <div className="text-xs font-bold text-[#0f0d0a]/70">
                {lang === "ar" ? "الملفات المرفوعة" : "Uploaded Files"}
              </div>
              <div className="font-display text-xl text-[#dc341e] mt-1">
                {billing.files_count} / {billing.max_files}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a]">
              <div className="text-xs font-bold text-[#0f0d0a]/70">
                {lang === "ar" ? "الحد الأقصى لحجم الملف" : "Max Upload Size"}
              </div>
              <div className="font-display text-xl text-[#0f0d0a] mt-1">
                {billing.max_upload_mb} MB
              </div>
            </div>
          </div>

          <form onSubmit={handleRedeem} className="pt-2 space-y-2.5">
            <label className="block text-xs font-extrabold flex items-center gap-1.5">
              <Ticket className="w-4 h-4 text-[#dc341e]" />
              <span>
                {lang === "ar"
                  ? "تفعيل كود الاشتراك المميز (10 أحرف/أرقام)"
                  : "Redeem 10-Character Premium Activation Code"}
              </span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                maxLength={10}
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="AB9K7M2P4Q"
                dir="ltr"
                className="flex-1 rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-4 py-2.5 text-sm font-display tracking-widest uppercase"
              />
              <button
                type="submit"
                disabled={redeeming}
                className="comic-btn px-6 py-2.5 rounded-xl bg-[#dc341e] text-white text-sm font-extrabold disabled:opacity-50"
              >
                {redeeming ? "..." : lang === "ar" ? "تفعيل الكود" : "Activate Code"}
              </button>
            </div>
            {redeemMsg && (
              <div
                className={`p-3 rounded-xl border-2 border-[#0f0d0a] text-xs font-extrabold ${
                  redeemMsg.ok ? "bg-[#ffc900] text-[#0f0d0a]" : "bg-[#dc341e] text-white"
                }`}
              >
                {redeemMsg.text}
              </div>
            )}
          </form>
        </div>
      )}

      {/* Teacher Preferences */}
      <form onSubmit={handleSave} className="rounded-xl bg-white comic-panel p-6 space-y-5">
        <div>
          <label className="block text-sm font-extrabold mb-1.5">
            {lang === "ar" ? "لغة الواجهة" : "Interface Language"}
          </label>
          <select
            value={lang}
            onChange={(e) => updateSettings({ interface_language: e.target.value as Lang })}
            className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2.5 text-sm font-bold"
          >
            <option value="ar">العربية (RTL)</option>
            <option value="fr">Français (LTR)</option>
            <option value="en">English (LTR)</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-extrabold mb-1.5">
            {lang === "ar" ? "نموذج Gemini المفضل" : "Preferred Gemini Model"}
          </label>
          <select
            value={preferredModel}
            onChange={(e) => setPreferredModel(e.target.value)}
            className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2.5 text-sm font-bold"
          >
            {(models.length > 0 ? models : ["gemini-3.5-flash", "gemini-3.5-flash-lite"]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-extrabold mb-1.5">
              {lang === "ar" ? "المادة الافتراضية" : "Default Subject"}
            </label>
            <select
              value={defaultSubject}
              onChange={(e) => setDefaultSubject(e.target.value)}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2.5 text-sm font-bold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s[lang]}>
                  {s[lang]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-extrabold mb-1.5">
              {lang === "ar" ? "المستوى الافتراضي" : "Default Grade"}
            </label>
            <select
              value={defaultGrade}
              onChange={(e) => setDefaultGrade(e.target.value)}
              className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2.5 text-sm font-bold"
            >
              {GRADES_TUNISIAN.map((g) => (
                <option key={g.id} value={g[lang]}>
                  {g[lang]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="comic-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1e40c9] text-white font-extrabold text-sm"
        >
          {saved && <Check className="w-4 h-4" />}
          <span>{saved ? (lang === "ar" ? "تم الحفظ" : "Saved") : t.saveChanges}</span>
        </button>
      </form>
    </div>
  );
}
