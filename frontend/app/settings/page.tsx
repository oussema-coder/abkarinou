"use client";

import React, { useEffect, useState } from "react";
import { Settings as SettingsIcon, Check } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { GRADES_TUNISIAN, SUBJECTS } from "@/lib/constants";
import { Lang } from "@/types";

export default function SettingsPage() {
  const { lang, t, settings, updateSettings } = useApp();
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
      <div className="bg-white comic-panel rounded-xl p-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#ffc900] border-2 border-[#0f0d0a] flex items-center justify-center">
          <SettingsIcon className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#0f0d0a]">{t.navSettings}</h1>
      </div>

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
