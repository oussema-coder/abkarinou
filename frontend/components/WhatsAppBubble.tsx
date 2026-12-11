"use client";

import React, { useEffect, useState } from "react";
import { MessageCircle, X, Send } from "lucide-react";
import { api } from "@/lib/api";
import { WhatsAppNumber } from "@/types";

export function WhatsAppBubble() {
  const [open, setOpen] = useState(false);
  const [numbers, setNumbers] = useState<WhatsAppNumber[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [priceLabel, setPriceLabel] = useState("");
  const [message, setMessage] = useState(
    "مرحباً، أريد الاستفسار أو طلب كود تفعيل الاشتراك المميز (Premium) في عبقرينو."
  );

  const loadConfig = () => {
    api
      .publicBillingConfig()
      .then((cfg) => {
        setNumbers(cfg.whatsapp_numbers || []);
        setPriceLabel(cfg.premium_price_label || "");
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadConfig();
    const onUpdate = () => loadConfig();
    window.addEventListener("ab9arino-config-updated", onUpdate);
    return () => window.removeEventListener("ab9arino-config-updated", onUpdate);
  }, []);

  const active = numbers[selectedIdx] || numbers[0] || null;

  const handleSendWhatsApp = () => {
    if (!active) return;
    const digits = active.number.replace(/[^\d]/g, "");
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed bottom-5 left-5 z-50" dir="rtl">
      {open && (
        <div className="mb-3 w-80 max-w-[90vw] rounded-2xl bg-white comic-panel overflow-hidden">
          <div className="bg-[#25D366] border-b-[3px] border-[#0f0d0a] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#0f0d0a] font-extrabold text-sm">
              <MessageCircle className="w-5 h-5" />
              <span>تواصل معنا عبر واتساب</span>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg bg-white border-2 border-[#0f0d0a]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 bg-[#f6f1e6]">
            {priceLabel && (
              <div className="px-3 py-1.5 rounded-xl bg-[#ffc900] border-2 border-[#0f0d0a] text-xs font-extrabold text-center">
                الاشتراك المميز: {priceLabel}
              </div>
            )}

            {numbers.length === 0 ? (
              <div className="p-3 rounded-xl bg-white border-2 border-[#0f0d0a] text-xs font-bold text-[#0f0d0a]/80 text-center">
                لم تتم إضافة أرقام واتساب بعد. يمكن للمسؤول إضافتها من لوحة الإدارة ← الإعدادات والواتساب.
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-extrabold mb-1">اختر الرقم:</label>
                  <div className="space-y-1.5">
                    {numbers.map((item, idx) => (
                      <button
                        key={`${item.number}-${idx}`}
                        type="button"
                        onClick={() => setSelectedIdx(idx)}
                        className={`w-full text-right px-3 py-2 rounded-xl border-2 border-[#0f0d0a] text-xs font-extrabold flex items-center justify-between transition ${
                          selectedIdx === idx ? "bg-[#0f0d0a] text-[#ffc900]" : "bg-white text-[#0f0d0a]"
                        }`}
                      >
                        <span>{item.label}</span>
                        <span dir="ltr">{item.number}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">رسالتك:</label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#0f0d0a] bg-white p-2.5 text-xs font-semibold focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="comic-btn w-full py-2.5 rounded-xl bg-[#25D366] text-[#0f0d0a] text-xs font-extrabold flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>إرسال مباشرة إلى واتساب</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="WhatsApp Support"
        className="comic-btn w-14 h-14 rounded-full bg-[#25D366] text-[#0f0d0a] flex items-center justify-center"
      >
        <MessageCircle className="w-7 h-7 stroke-[2.5]" />
      </button>
    </div>
  );
}
