"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";

/**
 * Easy-to-replace Logo component for Ab9arino (عبقرينو).
 * Simply replace `/public/logo.png` to update the brand logo across the entire app.
 */
export function Logo({ size = 40 }: { size?: number }) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-sm shrink-0"
      >
        <Sparkles className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src="/logo.png"
      alt="Ab9arino Logo"
      width={size}
      height={size}
      onError={() => setImgError(true)}
      className="rounded-xl object-contain shrink-0 bg-white"
      style={{ width: size, height: size }}
    />
  );
}
