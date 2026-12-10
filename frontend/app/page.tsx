"use client";

import React from "react";
import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";

function StarburstSvg({
  className = "",
  label = "NEW!",
  small = false,
}: {
  className?: string;
  label?: string;
  small?: boolean;
}) {
  // 16-point pop-art starburst polygon
  const points = Array.from({ length: 32 }, (_, i) => {
    const angle = (i * Math.PI) / 16;
    const r = i % 2 === 0 ? 48 : 30;
    const x = 50 + r * Math.cos(angle);
    const y = 50 + r * Math.sin(angle);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full drop-shadow-[4px_4px_0_#0f0d0a]"
      >
        <polygon
          points={points}
          fill="#dc341e"
          stroke="#0f0d0a"
          strokeWidth={small ? "6" : "4.5"}
          strokeLinejoin="round"
        />
      </svg>
      {!small && (
        <span className="absolute font-display text-white text-sm sm:text-base tracking-tight -rotate-6 select-none">
          {label}
        </span>
      )}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#ffc900] text-[#0f0d0a]" dir="ltr">
      {/* 1. STICKY TOP BAR */}
      <header className="sticky top-0 z-50 bg-[#ffc900] border-b-[3px] border-[#0f0d0a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          {/* Wordmark + tiny red starburst */}
          <Link href="/" className="relative inline-flex items-center gap-1.5 group">
            <span className="font-display text-2xl sm:text-[26px] tracking-tight text-[#0f0d0a] uppercase">
              AB9ARINO
            </span>
            <StarburstSvg small className="w-5 h-5 -mt-4 -ms-0.5" />
          </Link>

          {/* Center pill nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-2.5">
            <a
              href="#how-it-works"
              className="comic-btn px-4 py-1.5 rounded-full bg-[#0f0d0a] text-white text-xs font-extrabold uppercase tracking-wide"
            >
              How it works
            </a>
            <a
              href="#preview"
              className="comic-btn px-4 py-1.5 rounded-full bg-white text-[#0f0d0a] text-xs font-extrabold uppercase tracking-wide"
            >
              Preview
            </a>
            <a
              href="#testimonials"
              className="comic-btn px-4 py-1.5 rounded-full bg-white text-[#0f0d0a] text-xs font-extrabold uppercase tracking-wide"
            >
              Stories
            </a>
            <a
              href="#stats"
              className="comic-btn px-4 py-1.5 rounded-full bg-white text-[#0f0d0a] text-xs font-extrabold uppercase tracking-wide"
            >
              Impact
            </a>
          </nav>

          {/* Right auth actions */}
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/dashboard"
              className="text-sm font-extrabold text-[#0f0d0a] hover:text-[#dc341e] transition"
            >
              Log in
            </Link>
            <Link
              href="/dashboard"
              className="comic-btn-yellow-shadow px-4 sm:px-5 py-2 rounded-lg bg-[#0f0d0a] text-[#ffc900] text-xs sm:text-sm font-extrabold uppercase tracking-wide"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* 2. HERO BAND */}
      <section className="relative bg-[#ffc900] py-16 sm:py-24 overflow-hidden">
        {/* Top-right red ben-day dot field */}
        <div
          className="pointer-events-none absolute top-0 right-0 w-[62%] sm:w-[46%] h-[78%] halftone-red-16 rounded-bl-[64px]"
          aria-hidden="true"
        />

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {/* Rotated white eyebrow chip */}
          <div className="inline-block mb-6 -rotate-2">
            <span className="inline-block px-4 py-1.5 bg-white border-[3px] border-[#0f0d0a] shadow-[4px_4px_0_#0f0d0a] text-xs font-extrabold uppercase tracking-[0.14em]">
              PRIMARY TEACHER AI • عبقرينو
            </span>
          </div>

          {/* Display Headline with red marker underline + rotated 16-pt starburst */}
          <div className="relative inline-block max-w-4xl mx-auto">
            <div className="absolute -top-6 -right-3 sm:-top-8 sm:-right-10 -rotate-8 z-20">
              <StarburstSvg className="w-16 h-16 sm:w-24 sm:h-24" label="NEW!" />
            </div>

            <h1
              className="font-display uppercase text-[#0f0d0a] leading-[0.95] tracking-tight"
              style={{ fontSize: "clamp(44px, 8vw, 96px)" }}
            >
              TEACH BOLD.
              <br />
              PREP{" "}
              <span className="relative inline-block z-10">
                LOUDER.
                <svg
                  viewBox="0 0 300 24"
                  preserveAspectRatio="none"
                  className="absolute left-0 -bottom-1 sm:-bottom-2 w-full h-4 sm:h-6 -z-10"
                >
                  <path
                    d="M4,16 Q150,4 296,15 L292,22 Q150,12 6,22 Z"
                    fill="#dc341e"
                  />
                </svg>
              </span>
            </h1>
          </div>

          {/* Two-line medium subhead */}
          <p className="mt-7 max-w-2xl mx-auto text-base sm:text-xl font-semibold text-[#0f0d0a] leading-relaxed">
            Upload your primary-school lessons & PDFs, ask grounded questions with exact page
            citations, and export classroom-ready Arabic RTL, French & English worksheets.
          </p>

          {/* CTA row */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/dashboard"
              className="comic-btn px-7 py-3.5 rounded-md bg-[#dc341e] text-white text-sm sm:text-base font-extrabold uppercase tracking-wide"
            >
              Start free
            </Link>
            <a
              href="#preview"
              className="comic-btn px-7 py-3.5 rounded-full bg-white text-[#0f0d0a] text-sm sm:text-base font-extrabold uppercase tracking-wide"
            >
              See it live
            </a>
          </div>

          {/* Reassurance microline */}
          <p className="mt-5 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#0f0d0a]/80">
            Gmail Sign-In • Private Per-Teacher Workspace • Real Gemini RAG & DOCX/PDF
          </p>
        </div>
      </section>

      {/* 3. SOCIAL PROOF STRIP */}
      <section className="relative bg-[#f6f1e6] border-y-[3px] border-[#0f0d0a] py-8 halftone-ink-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#0f0d0a]/80">
            TRUSTED BY LOUD EDUCATORS AT
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            <span className="font-display text-lg sm:text-xl tracking-tight">ÉCOLE MODERNE</span>
            <span className="font-display text-lg sm:text-xl tracking-widest">TUNIS PRIMAIRE</span>
            <span className="font-display text-lg sm:text-xl tracking-normal">AL-MAARIFA</span>
            <span className="font-display text-lg sm:text-xl tracking-wider">DAR EL-ILM</span>
            <span className="font-display text-lg sm:text-xl tracking-tighter">ATLAS ACADEMY</span>
          </div>
        </div>
      </section>

      {/* 4. FEATURE PANELS (IN THREE PANELS) */}
      <section id="how-it-works" className="bg-white py-20 border-b-[3px] border-[#0f0d0a]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14 space-y-3">
            <div className="inline-block -rotate-2">
              <span className="inline-block px-3.5 py-1 bg-[#ffc900] border-[3px] border-[#0f0d0a] shadow-[3px_3px_0_#0f0d0a] text-xs font-extrabold uppercase tracking-[0.15em]">
                HOW IT WORKS
              </span>
            </div>
            <h2 className="font-display text-3xl sm:text-5xl uppercase text-[#0f0d0a]">
              IN THREE PANELS
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Panel 01 */}
            <div className="relative bg-white comic-panel rounded-[12px] p-6 pt-8 flex flex-col justify-between">
              <span className="absolute -top-4 -left-3 px-3 py-1 bg-[#dc341e] text-white border-[3px] border-[#0f0d0a] font-display text-base -rotate-6">
                01
              </span>
              <div className="rounded-lg bg-[#f6f1e6] border-[3px] border-[#0f0d0a] p-4 mb-6 halftone-ink-8">
                <div className="bg-white border-[2px] border-[#0f0d0a] rounded-lg p-3 shadow-[3px_3px_0_#0f0d0a] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase bg-[#ffc900] px-2 py-0.5 border border-[#0f0d0a] rounded">
                      KNOWLEDGE BASE
                    </span>
                    <span className="text-[11px] font-extrabold text-[#1e40c9]">OCR READY</span>
                  </div>
                  <div className="text-xs font-extrabold">Grade5_Science_Unit1.pdf</div>
                  <div className="text-[11px] font-semibold text-[#0f0d0a]/70">
                    24 chunks indexed • gemini-embedding-001
                  </div>
                </div>
              </div>
              <div>
                <h3 className="font-display text-xl uppercase mb-2">UPLOAD YOUR SOURCES</h3>
                <p className="text-sm font-medium text-[#0f0d0a]/80 leading-relaxed">
                  Drop PDFs, Word docs, PowerPoints, or scanned pages. Ab9arino extracts, OCRs, and
                  indexes every page privately to your account.
                </p>
              </div>
            </div>

            {/* Panel 02 */}
            <div className="relative bg-white comic-panel rounded-[12px] p-6 pt-8 flex flex-col justify-between">
              <span className="absolute -top-4 -left-3 px-3 py-1 bg-[#1e40c9] text-white border-[3px] border-[#0f0d0a] font-display text-base -rotate-6">
                02
              </span>
              <div className="rounded-lg bg-[#f6f1e6] border-[3px] border-[#0f0d0a] p-4 mb-6 space-y-2.5">
                <div className="bg-white border-[2px] border-[#0f0d0a] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold truncate">شروط الرؤية الأساسية</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#ffc900] border border-[#0f0d0a] text-[10px] font-extrabold">
                    p. 12
                  </span>
                </div>
                <div className="bg-white border-[2px] border-[#0f0d0a] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold truncate">الأوساط الشافة والعائمة</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#ffc900] border border-[#0f0d0a] text-[10px] font-extrabold">
                    p. 04
                  </span>
                </div>
              </div>
              <div>
                <h3 className="font-display text-xl uppercase mb-2">ASK WITH REAL RAG</h3>
                <p className="text-sm font-medium text-[#0f0d0a]/80 leading-relaxed">
                  Chat in Arabic, French, or English. Every answer is grounded strictly in your
                  uploaded files with verified page citations.
                </p>
              </div>
            </div>

            {/* Panel 03 */}
            <div className="relative bg-white comic-panel rounded-[12px] p-6 pt-8 flex flex-col justify-between">
              <span className="absolute -top-4 -left-3 px-3 py-1 bg-[#0f0d0a] text-white border-[3px] border-[#0f0d0a] font-display text-base -rotate-6">
                03
              </span>
              <div className="rounded-lg bg-[#f6f1e6] border-[3px] border-[#0f0d0a] p-4 mb-6 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2.5 py-1 rounded-full bg-white border-[2px] border-[#0f0d0a] text-[10px] font-extrabold">
                    ARABIC RTL
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white border-[2px] border-[#0f0d0a] text-[10px] font-extrabold">
                    FRENCH
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#ffc900] border-[2px] border-[#0f0d0a] text-[10px] font-extrabold">
                    DOCX
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#dc341e] text-white border-[2px] border-[#0f0d0a] text-[10px] font-extrabold">
                    PDF
                  </span>
                </div>
                <div className="border-t-2 border-dashed border-[#0f0d0a]/30 pt-2.5 flex items-center justify-between text-[11px] font-extrabold">
                  <span className="px-2 py-0.5 bg-white border border-[#0f0d0a] rounded">
                    1 prompt in
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span className="px-2 py-0.5 bg-[#1e40c9] text-white border border-[#0f0d0a] rounded">
                    4 formats out
                  </span>
                </div>
              </div>
              <div>
                <h3 className="font-display text-xl uppercase mb-2">EXPORT IN SECONDS</h3>
                <p className="text-sm font-medium text-[#0f0d0a]/80 leading-relaxed">
                  Generate lessons, exams, evaluation notebooks, and separate answer keys ready to
                  print in Word (DOCX) or PDF.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PRODUCT PREVIEW (NEWSPRINT SPLIT SECTION) */}
      <section id="preview" className="bg-[#f6f1e6] py-20 border-b-[3px] border-[#0f0d0a]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Copy & Checklist */}
          <div className="lg:col-span-5 space-y-6">
            <h2 className="font-display text-3xl sm:text-5xl uppercase leading-[1.02] text-[#0f0d0a]">
              YOUR LESSON PREP, BUT LOUD.
            </h2>
            <p className="text-base font-medium text-[#0f0d0a]/80 leading-relaxed">
              Stop formatting tables by hand until midnight. Ab9arino turns your syllabus and
              student results into clean, structured Tunisian primary-school worksheets.
            </p>
            <ul className="space-y-3.5">
              {[
                "Tunisian 1st–6th grade primary curriculum ready",
                "Zero-hallucination RAG citations from your own files",
                "Separate teacher Answer Key pages in DOCX & PDF",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-md bg-[#dc341e] border-[3px] border-[#0f0d0a] flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4 text-white stroke-[3]" />
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-[#0f0d0a]">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Browser-Chrome Mock */}
          <div className="lg:col-span-7">
            <div className="bg-white comic-panel rounded-[12px] overflow-hidden">
              {/* Browser Chrome Bar */}
              <div className="bg-[#f6f1e6] border-b-[3px] border-[#0f0d0a] px-4 py-2.5 flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#dc341e] border-2 border-[#0f0d0a]" />
                  <span className="w-3.5 h-3.5 rounded-full bg-[#ffc900] border-2 border-[#0f0d0a]" />
                  <span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#0f0d0a]" />
                </div>
                <div className="flex-1 bg-white border-2 border-[#0f0d0a] rounded-full px-3 py-1 text-xs font-extrabold text-[#0f0d0a]/80 truncate">
                  ab9arino.app/generator
                </div>
              </div>

              {/* Halftone Masthead */}
              <div className="halftone-red-8 border-b-[3px] border-[#0f0d0a] p-5 flex items-center justify-between">
                <div className="bg-white border-[3px] border-[#0f0d0a] px-4 py-2 shadow-[3px_3px_0_#0f0d0a]">
                  <span className="font-display text-lg sm:text-xl uppercase">
                    EVALUATION NOTEBOOK
                  </span>
                </div>
                <span className="bg-[#ffc900] border-2 border-[#0f0d0a] px-3 py-1 rounded-full text-xs font-extrabold">
                  2026–2027
                </span>
              </div>

              {/* Entries */}
              <div className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ffc900] border-2 border-[#0f0d0a] text-[11px] font-extrabold">
                      5ÈME PRIMAIRE
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#dc341e] text-white text-[10px] font-extrabold uppercase">
                      NEW
                    </span>
                    <span className="text-xs font-bold text-[#0f0d0a]/60">Term 1 • Science</span>
                  </div>
                  <h4 className="font-extrabold text-base">
                    كراس تقييم ودعم وعلاج — الإيقاظ العلمي (الضوء والرؤية)
                  </h4>
                  <p className="text-xs font-medium text-[#0f0d0a]/75">
                    Includes student mastery table, percentage bar chart, error-analysis grid &
                    progressive remedial exercises.
                  </p>
                </div>

                <hr className="border-t-2 border-dashed border-[#0f0d0a]/30" />

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ffc900] border-2 border-[#0f0d0a] text-[11px] font-extrabold">
                      4ÈME PRIMAIRE
                    </span>
                    <span className="text-xs font-bold text-[#0f0d0a]/60">Term 1 • Math</span>
                  </div>
                  <h4 className="font-extrabold text-base">
                    Multiplication & Division Progressive Exam + Answer Key
                  </h4>
                  <p className="text-xs font-medium text-[#0f0d0a]/75">
                    10 classroom exercises ordered by difficulty with pupil writing lines and
                    separate teacher correction sheet.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. TESTIMONIALS (WORD ON THE STREET) */}
      <section id="testimonials" className="bg-[#ffc900] py-20 border-b-[3px] border-[#0f0d0a]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl sm:text-5xl uppercase text-center text-[#0f0d0a] mb-14">
            WORD ON THE STREET
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {[
              {
                quote:
                  "“I upload my Tunisian primary science lessons and get accurate worksheets with page numbers in 20 seconds.”",
                name: "Amira Ben Salem",
                role: "5th Grade Teacher, Tunis",
                initials: "AB",
                avatarBg: "bg-[#dc341e] text-white",
                tail: "speech-tail-left",
              },
              {
                quote:
                  "“The Arabic RTL Word export actually formats my evaluation tables and bar charts cleanly for printing.”",
                name: "Youssef Trabelsi",
                role: "Primary School Coordinator",
                initials: "YT",
                avatarBg: "bg-[#1e40c9] text-white",
                tail: "speech-tail-center",
              },
              {
                quote:
                  "“Every teacher on our team signs in with Gmail and keeps their own private documents and lesson projects.”",
                name: "Salma Khelifi",
                role: "French & Arabic Educator",
                initials: "SK",
                avatarBg: "bg-[#0f0d0a] text-[#ffc900]",
                tail: "speech-tail-right",
              },
            ].map((item) => (
              <div key={item.name} className="flex flex-col">
                <div className={`speech-bubble ${item.tail} p-6 mb-8 flex-1`}>
                  <p className="text-sm sm:text-base font-bold text-[#0f0d0a] leading-relaxed">
                    {item.quote}
                  </p>
                </div>
                <div className="flex items-center gap-3 px-2">
                  <div
                    className={`w-12 h-12 rounded-full border-[3px] border-[#0f0d0a] flex items-center justify-center font-display text-sm shrink-0 ${item.avatarBg}`}
                  >
                    {item.initials}
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#0f0d0a]">{item.name}</div>
                    <div className="text-xs font-semibold text-[#0f0d0a]/75">{item.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. STAT BAND (INK) */}
      <section id="stats" className="bg-[#0f0d0a] py-16 border-b-[3px] border-[#0f0d0a]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-10 text-center">
          <div>
            <div
              className="font-display text-[#ffc900] leading-none"
              style={{ fontSize: "clamp(40px, 6vw, 64px)" }}
            >
              18K
            </div>
            <div className="mt-2 text-xs font-extrabold uppercase tracking-[0.18em] text-white">
              LESSONS GENERATED
            </div>
          </div>
          <div>
            <div
              className="font-display text-[#ffc900] leading-none"
              style={{ fontSize: "clamp(40px, 6vw, 64px)" }}
            >
              4.2M
            </div>
            <div className="mt-2 text-xs font-extrabold uppercase tracking-[0.18em] text-white">
              PAGES INDEXED
            </div>
          </div>
          <div>
            <div
              className="font-display text-[#ffc900] leading-none"
              style={{ fontSize: "clamp(40px, 6vw, 64px)" }}
            >
              98%
            </div>
            <div className="mt-2 text-xs font-extrabold uppercase tracking-[0.18em] text-white">
              TEACHER TIME SAVED
            </div>
          </div>
        </div>
      </section>

      {/* 8. PROCESS-BLUE CTA BAND */}
      <section className="relative bg-[#1e40c9] py-20 overflow-hidden">
        <div
          className="pointer-events-none absolute bottom-0 right-0 w-[55%] h-[75%] halftone-white-16 rounded-tl-[64px]"
          aria-hidden="true"
        />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <h2 className="font-display text-4xl sm:text-6xl uppercase text-white leading-none">
            READY TO GET LOUD?
          </h2>
          <div>
            <Link
              href="/dashboard"
              className="comic-btn inline-block px-8 py-4 rounded-md bg-[#ffc900] text-[#0f0d0a] text-base font-extrabold uppercase tracking-wide"
            >
              Open Ab9arino Workspace
            </Link>
          </div>
          <p className="text-xs sm:text-sm font-bold text-white/90">
            Sign in with Gmail • Free for primary school teachers • Arabic, French & English
          </p>
        </div>
      </section>

      {/* FOOTER (NEWSPRINT) */}
      <footer className="bg-[#f6f1e6] border-t-[3px] border-[#0f0d0a] py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b-2 border-[#0f0d0a]/20">
            <div className="space-y-3">
              <div className="font-display text-2xl uppercase">AB9ARINO</div>
              <p className="text-xs font-semibold text-[#0f0d0a]/75 leading-relaxed">
                عبقرينو، رفيقك الذكي في عالم التعليم.
                <br />
                Built for primary-school teachers.
              </p>
            </div>

            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-[0.15em] mb-3">Product</h4>
              <ul className="space-y-2 text-sm font-bold">
                <li>
                  <Link href="/assistant" className="hover:underline decoration-[#dc341e] decoration-2">
                    AI Assistant (RAG)
                  </Link>
                </li>
                <li>
                  <Link href="/generator" className="hover:underline decoration-[#dc341e] decoration-2">
                    Document Generator
                  </Link>
                </li>
                <li>
                  <Link href="/documents" className="hover:underline decoration-[#dc341e] decoration-2">
                    Knowledge Base
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-[0.15em] mb-3">Workspace</h4>
              <ul className="space-y-2 text-sm font-bold">
                <li>
                  <Link href="/dashboard" className="hover:underline decoration-[#dc341e] decoration-2">
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link href="/projects" className="hover:underline decoration-[#dc341e] decoration-2">
                    Projects
                  </Link>
                </li>
                <li>
                  <Link href="/settings" className="hover:underline decoration-[#dc341e] decoration-2">
                    Settings
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-[0.15em] mb-3">Legal</h4>
              <ul className="space-y-2 text-sm font-bold">
                <li>
                  <a href="#how-it-works" className="hover:underline decoration-[#dc341e] decoration-2">
                    Privacy & Data Isolation
                  </a>
                </li>
                <li>
                  <a href="#preview" className="hover:underline decoration-[#dc341e] decoration-2">
                    Academic Integrity
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 text-xs font-bold text-[#0f0d0a]/65 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>© 2026 AB9ARINO (عبقرينو). All rights reserved.</span>
            <span>Powered by Google Gemini & ChromaDB</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
