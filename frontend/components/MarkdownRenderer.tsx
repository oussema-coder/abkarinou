"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="prose prose-slate dark:prose-invert max-w-none prose-headings:font-bold prose-h1:text-xl prose-h1:text-[#1E3A8A] dark:prose-h1:text-blue-300 prose-h2:text-lg prose-h2:text-[#2563EB] dark:prose-h2:text-blue-400 prose-h3:text-base prose-h3:text-[#EF4444] dark:prose-h3:text-red-400 prose-p:leading-relaxed prose-li:leading-relaxed prose-table:border-collapse prose-th:bg-[#EFF6FF] dark:prose-th:bg-slate-800 prose-th:p-2 prose-td:p-2 prose-th:border prose-td:border prose-th:border-slate-200 prose-td:border-slate-200 dark:prose-th:border-slate-700 dark:prose-td:border-slate-700">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
