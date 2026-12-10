"use client";

import React, { useEffect, useState } from "react";
import { FolderKanban, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import { GRADES_TUNISIAN, SUBJECTS } from "@/lib/constants";
import { Project } from "@/types";

export default function ProjectsPage() {
  const { lang, t } = useApp();
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState("");
  const [color, setColor] = useState("#1e40c9");

  const load = () => {
    api.listProjects().then(setProjects).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await api.createProject({
      name: name.trim(),
      description: description.trim() || undefined,
      subject: subject || undefined,
      grade: grade || undefined,
      color,
    });
    setName("");
    setDescription("");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white comic-panel rounded-xl p-5">
        <h1 className="text-2xl font-extrabold text-[#0f0d0a]">{t.navProjects}</h1>
        <p className="text-sm font-semibold text-[#0f0d0a]/75 mt-1">
          {lang === "ar"
            ? "نظّم دروسك ووثائقك حسب القسم أو الثلاثي أو المادة."
            : "Organize your lessons, exams, and reference documents into teaching projects."}
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-xl bg-[#f6f1e6] comic-panel p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={lang === "ar" ? "اسم المشروع (مثال: الثلاثي الثاني - س4)" : "Project name"}
          className="rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2 text-sm font-bold"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={lang === "ar" ? "وصف مختصر" : "Description"}
          className="rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2 text-sm font-semibold"
        />
        <select
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2 text-sm font-bold"
        >
          <option value="">{lang === "ar" ? "المادة" : "Subject"}</option>
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s[lang]}>
              {s[lang]}
            </option>
          ))}
        </select>
        <select
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
          className="rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2 text-sm font-bold"
        >
          <option value="">{lang === "ar" ? "المستوى" : "Grade"}</option>
          {GRADES_TUNISIAN.map((g) => (
            <option key={g.id} value={g[lang]}>
              {g[lang]}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="rounded-xl border-2 border-[#0f0d0a] bg-white px-2 py-2 text-sm font-bold"
          >
            <option value="#1e40c9">Blue</option>
            <option value="#dc341e">Red</option>
            <option value="#0f0d0a">Ink</option>
          </select>
          <button
            type="submit"
            className="comic-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#dc341e] text-white text-sm font-extrabold px-4 py-2"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === "ar" ? "إضافة" : "Create"}</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {projects.map((p) => (
          <div
            key={p.id}
            className="rounded-xl bg-white comic-panel p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div
                  className="w-10 h-10 rounded-xl border-2 border-[#0f0d0a] flex items-center justify-center text-white"
                  style={{ backgroundColor: p.color }}
                >
                  <FolderKanban className="w-5 h-5" />
                </div>
                <button
                  onClick={() => api.deleteProject(p.id).then(load)}
                  className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-[#f6f1e6] hover:bg-[#dc341e] hover:text-white"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <h2 className="text-base font-extrabold text-[#0f0d0a]">{p.name}</h2>
              {p.description && <p className="text-xs font-semibold text-[#0f0d0a]/70 mt-1">{p.description}</p>}
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
              {p.subject && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#ffc900] border-2 border-[#0f0d0a]">
                  {p.subject}
                </span>
              )}
              {p.grade && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#f6f1e6] border-2 border-[#0f0d0a]">
                  {p.grade}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
