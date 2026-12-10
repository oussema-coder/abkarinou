"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="prose max-w-none text-[#0f0d0a] prose-headings:font-extrabold prose-h1:text-xl prose-h1:text-[#0f0d0a] prose-h2:text-lg prose-h2:text-[#1e40c9] prose-h3:text-base prose-h3:text-[#dc341e] prose-p:leading-relaxed prose-li:leading-relaxed prose-table:border-collapse prose-th:bg-[#ffc900] prose-th:text-[#0f0d0a] prose-th:p-2 prose-td:p-2 prose-th:border-2 prose-td:border-2 prose-th:border-[#0f0d0a] prose-td:border-[#0f0d0a] prose-td:bg-white">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
