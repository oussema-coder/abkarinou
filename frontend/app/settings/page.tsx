"use client";

import React, { useEffect, useState } from "react";
import { Settings as SettingsIcon, Check } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { GRADES_TUNISIAN, SUBJECTS } from "@/lib/constants";
import { Lang } from "@/types";

export default function SettingsPage() {
  const { lang, t, darkMode, settings, updateSettings } = useApp();
  const [models, setModels] = useState<string[]>([]);
  const [preferredModel, setPreferredModel] = useState(settings?.preferred_model || "gemini-3.5-flash");
  const [defaultGrade, setDefaultGrade] = useState(settings?.default_grade || GRADES_TUNISIAN[3][lang]);
  const [defaultSubject, setDefaultSubject] = useState(settings?.default_subject || SUBJECTS[0][lang]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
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

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-2.5">
        <SettingsIcon className="w-6 h-6 text-[#2563EB]" />
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{t.navSettings}</h1>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-5 shadow-xs"
      >
        <div>
          <label className="block text-sm font-bold mb-1.5">
            {lang === "ar" ? "لغة الواجهة" : "Interface Language"}
          </label>
          <select
            value={lang}
            onChange={(e) => updateSettings({ interface_language: e.target.value as Lang })}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2.5 text-sm"
          >
            <option value="ar">العربية (RTL)</option>
            <option value="fr">Français (LTR)</option>
            <option value="en">English (LTR)</option>
          </select>
        </div>

        <div className="flex items-center justify-between py-2">
          <div>
            <div className="text-sm font-bold">{lang === "ar" ? "الوضع الليلي" : "Dark Mode"}</div>
            <div className="text-xs text-slate-500">
              {lang === "ar" ? "تفعيل المظهر الداكن اختيارياً" : "Optional dark theme"}
            </div>
          </div>
          <input
            type="checkbox"
            checked={darkMode}
            onChange={(e) => updateSettings({ dark_mode: e.target.checked })}
            className="w-5 h-5 accent-[#2563EB]"
          />
        </div>

        <div>
          <label className="block text-sm font-bold mb-1.5">
            {lang === "ar" ? "نموذج Gemini المفضل" : "Preferred Gemini Model"}
          </label>
          <select
            value={preferredModel}
            onChange={(e) => setPreferredModel(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2.5 text-sm"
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
            <label className="block text-sm font-bold mb-1.5">
              {lang === "ar" ? "المادة الافتراضية" : "Default Subject"}
            </label>
            <select
              value={defaultSubject}
              onChange={(e) => setDefaultSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2.5 text-sm"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s[lang]}>
                  {s[lang]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold mb-1.5">
              {lang === "ar" ? "المستوى الافتراضي" : "Default Grade"}
            </label>
            <select
              value={defaultGrade}
              onChange={(e) => setDefaultGrade(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2.5 text-sm"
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
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white font-semibold text-sm hover:bg-blue-700 transition"
        >
          {saved && <Check className="w-4 h-4" />}
          <span>{saved ? (lang === "ar" ? "تم الحفظ" : "Saved") : t.saveChanges}</span>
        </button>
      </form>
    </div>
  );
}
