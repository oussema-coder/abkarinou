"use client";

import React, { useEffect, useState } from "react";
import {
  Shield,
  Users,
  FileText,
  Ticket,
  Sliders,
  Trash2,
  Plus,
  Copy,
  Check,
  Crown,
  Ban,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  ShieldAlert,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { api } from "@/lib/api";
import {
  AdminDocument,
  AdminUser,
  PromoCode,
  SecurityOverview,
  SiteConfig,
  WhatsAppNumber,
} from "@/types";

type AdminTab = "users" | "files" | "codes" | "security" | "config";

export default function AdminPage() {
  const { user } = useApp();
  const [tab, setTab] = useState<AdminTab>("users");
  const [stats, setStats] = useState<{
    total_users: number;
    premium_users: number;
    total_documents: number;
    total_generated: number;
    total_storage_bytes: number;
    total_ai_requests: number;
  } | null>(null);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [docs, setDocs] = useState<AdminDocument[]>([]);
  const [codes, setCodes] = useState<PromoCode[]>([]);
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [security, setSecurity] = useState<SecurityOverview | null>(null);
  const [manualBlockIp, setManualBlockIp] = useState("");
  const [manualBlockReason, setManualBlockReason] = useState("تعدد الحسابات أو نشاط مشبوه");

  // New promo code form
  const [offerLabel, setOfferLabel] = useState("عرض الثلاثي - اشتراك مميز");
  const [durationDays, setDurationDays] = useState(30);
  const [maxUses, setMaxUses] = useState(1);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // WhatsApp form
  const [waLabel, setWaLabel] = useState("");
  const [waNumber, setWaNumber] = useState("");
  const [configSaved, setConfigSaved] = useState(false);

  const loadAll = async () => {
    try {
      const [s, u, d, c, cfg, sec] = await Promise.all([
        api.adminStats(),
        api.adminUsers(),
        api.adminDocuments(),
        api.adminListCodes(),
        api.adminGetConfig(),
        api.adminSecurityOverview(),
      ]);
      setStats(s);
      setUsers(u);
      setDocs(d);
      setCodes(c);
      setConfig(cfg);
      setSecurity(sec);
    } catch {
      // handled by access gate
    }
  };

  useEffect(() => {
    if (user?.is_admin) {
      loadAll();
    }
  }, [user]);

  if (!user?.is_admin) {
    return (
      <div className="max-w-lg mx-auto mt-12 bg-white comic-panel rounded-2xl p-8 text-center space-y-3">
        <Shield className="w-12 h-12 text-[#dc341e] mx-auto" />
        <h1 className="text-xl font-extrabold">وصول مقيّد — خاص بالإدارة</h1>
        <p className="text-sm font-semibold text-[#0f0d0a]/75">
          هذا الحساب لا يملك صلاحيات الإدارة. أضف بريدك في متغير البيئة ADMIN_EMAILS.
        </p>
      </div>
    );
  }

  const formatBytes = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.adminCreateCode({
      offer_label: offerLabel,
      duration_days: durationDays,
      max_uses: maxUses,
    });
    loadAll();
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    await api.adminUpdateConfig(config);
    window.dispatchEvent(new Event("ab9arino-config-updated"));
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 2000);
  };

  const addWhatsAppNumber = () => {
    if (!config || !waLabel.trim() || !waNumber.trim()) return;
    const updated: WhatsAppNumber[] = [
      ...(config.whatsapp_numbers || []),
      { label: waLabel.trim(), number: waNumber.trim() },
    ];
    setConfig({ ...config, whatsapp_numbers: updated });
    setWaLabel("");
    setWaNumber("");
  };

  const removeWhatsAppNumber = (idx: number) => {
    if (!config) return;
    setConfig({
      ...config,
      whatsapp_numbers: config.whatsapp_numbers.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white comic-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0f0d0a] text-[#ffc900] border-2 border-[#0f0d0a] flex items-center justify-center">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0f0d0a]">لوحة تحكم الإدارة (SaaS Admin)</h1>
            <p className="text-xs font-bold text-[#0f0d0a]/70">
              إدارة المستخدمين، الملفات المرفوعة، أكواد التفعيل، حدود الاستخدام، وأرقام الواتساب
            </p>
          </div>
        </div>
        <button
          onClick={loadAll}
          className="comic-btn px-4 py-2 rounded-xl bg-[#ffc900] text-[#0f0d0a] text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>تحديث</span>
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "إجمالي المستخدمين", val: stats.total_users, color: "text-[#1e40c9]" },
            { label: "مشتركو Premium", val: stats.premium_users, color: "text-[#dc341e]" },
            { label: "الملفات المرفوعة", val: stats.total_documents, color: "text-[#0f0d0a]" },
            { label: "المساحة المستعملة", val: formatBytes(stats.total_storage_bytes), color: "text-[#1e40c9]" },
            { label: "طلبات الذكاء الاصطناعي", val: stats.total_ai_requests, color: "text-[#dc341e]" },
          ].map((s) => (
            <div key={s.label} className="bg-white comic-panel rounded-xl p-4">
              <div className="text-[11px] font-extrabold text-[#0f0d0a]/70">{s.label}</div>
              <div className={`font-display text-2xl mt-1 ${s.color}`}>{s.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "users", label: "المستخدمون", icon: Users },
          { id: "files", label: "كل الملفات", icon: FileText },
          { id: "codes", label: "أكواد التفعيل (10 أحرف)", icon: Ticket },
          {
            id: "security",
            label: `الأمان وتنبيهات IP (${security?.multi_account_ips.length || 0})`,
            icon: ShieldAlert,
          },
          { id: "config", label: "الإعدادات والواتساب", icon: Sliders },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as AdminTab)}
              className={`comic-btn px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 ${
                active ? "bg-[#0f0d0a] text-[#ffc900]" : "bg-white text-[#0f0d0a]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: USERS CRUD */}
      {tab === "users" && (
        <div className="bg-white comic-panel rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="bg-[#0f0d0a] text-[#ffc900]">
                <th className="p-3">المستخدم</th>
                <th className="p-3">الخطة</th>
                <th className="p-3">الرصيد والتوكنز (اليوم / الكل)</th>
                <th className="p-3">الملفات</th>
                <th className="p-3">الحالة</th>
                <th className="p-3">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#0f0d0a]/20 font-bold">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#f6f1e6]">
                  <td className="p-3">
                    <div className="font-extrabold">{u.name}</div>
                    <div className="text-[11px] text-[#0f0d0a]/70">{u.email}</div>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border-2 border-[#0f0d0a] text-[10px] font-extrabold ${
                        u.plan === "premium" ? "bg-[#ffc900]" : "bg-white"
                      }`}
                    >
                      {u.plan.toUpperCase()}
                    </span>
                  </td>
                  <td className="p-3">
                    <div>{u.credits_used_today} / {u.credits_used_total} نقطة</div>
                    <div className="text-[10px] text-[#0f0d0a]/65">
                      {u.tokens_today.toLocaleString()} / {u.tokens_total.toLocaleString()} tokens
                    </div>
                  </td>
                  <td className="p-3">
                    {u.doc_count} ({formatBytes(u.storage_bytes)})
                  </td>
                  <td className="p-3">
                    {u.is_active ? (
                      <span className="text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> نشط
                      </span>
                    ) : (
                      <span className="text-[#dc341e] inline-flex items-center gap-1">
                        <Ban className="w-3.5 h-3.5" /> موقوف
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() =>
                          api.adminUpdateUser(u.id, { premium_days: 30 }).then(loadAll)
                        }
                        className="px-2 py-1 rounded-lg bg-[#ffc900] border-2 border-[#0f0d0a] text-[10px] font-extrabold inline-flex items-center gap-1"
                      >
                        <Crown className="w-3 h-3" /> +30 يوم
                      </button>
                      <button
                        onClick={() =>
                          api
                            .adminUpdateUser(u.id, {
                              plan: u.plan === "premium" ? "free" : "premium",
                            })
                            .then(loadAll)
                        }
                        className="px-2 py-1 rounded-lg bg-white border-2 border-[#0f0d0a] text-[10px] font-extrabold"
                      >
                        {u.plan === "premium" ? "تحويل لـ Free" : "تحويل لـ Premium"}
                      </button>
                      <button
                        onClick={() =>
                          api.adminUpdateUser(u.id, { reset_daily_usage: true }).then(loadAll)
                        }
                        className="px-2 py-1 rounded-lg bg-white border-2 border-[#0f0d0a] text-[10px] font-extrabold"
                      >
                        تصفير العداد
                      </button>
                      <button
                        onClick={() =>
                          api.adminUpdateUser(u.id, { is_active: !u.is_active }).then(loadAll)
                        }
                        className="px-2 py-1 rounded-lg bg-white border-2 border-[#0f0d0a] text-[10px] font-extrabold"
                      >
                        {u.is_active ? "إيقاف" : "تفعيل"}
                      </button>
                      <button
                        onClick={() => api.adminDeleteUser(u.id).then(loadAll)}
                        className="p-1.5 rounded-lg bg-[#dc341e] text-white border-2 border-[#0f0d0a]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: ALL USER FILES */}
      {tab === "files" && (
        <div className="bg-white comic-panel rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="bg-[#1e40c9] text-white">
                <th className="p-3">الملف</th>
                <th className="p-3">المالك (البريد)</th>
                <th className="p-3">النوع / الحجم</th>
                <th className="p-3">الحالة / المقاطع</th>
                <th className="p-3">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#0f0d0a]/20 font-bold">
              {docs.map((d) => (
                <tr key={d.id} className="hover:bg-[#f6f1e6]">
                  <td className="p-3 font-extrabold">{d.title}</td>
                  <td className="p-3">{d.owner_email}</td>
                  <td className="p-3 uppercase">
                    {d.file_type} • {formatBytes(d.file_size)}
                  </td>
                  <td className="p-3">
                    {d.status} ({d.chunk_count} chunks)
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => api.adminDeleteDocument(d.id).then(loadAll)}
                      className="p-1.5 rounded-lg bg-[#dc341e] text-white border-2 border-[#0f0d0a]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: 10-CHAR PROMO CODES */}
      {tab === "codes" && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateCode}
            className="bg-[#f6f1e6] comic-panel rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-extrabold mb-1">اسم العرض</label>
              <input
                required
                value={offerLabel}
                onChange={(e) => setOfferLabel(e.target.value)}
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">المدة (بالأيام)</label>
              <input
                type="number"
                min={1}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">الحد الأقصى للاستخدامات</label>
              <input
                type="number"
                min={1}
                value={maxUses}
                onChange={(e) => setMaxUses(Number(e.target.value))}
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
            <button
              type="submit"
              className="comic-btn py-2.5 px-4 rounded-xl bg-[#dc341e] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>توليد كود (10 أحرف)</span>
            </button>
          </form>

          <div className="bg-white comic-panel rounded-xl overflow-x-auto">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="bg-[#0f0d0a] text-[#ffc900]">
                  <th className="p-3">الكود</th>
                  <th className="p-3">العرض</th>
                  <th className="p-3">المدة</th>
                  <th className="p-3">الاستخدامات</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[#0f0d0a]/20 font-bold">
                {codes.map((c) => (
                  <tr key={c.code} className="hover:bg-[#f6f1e6]">
                    <td className="p-3 font-display text-sm tracking-wider" dir="ltr">
                      {c.code}
                    </td>
                    <td className="p-3">{c.offer_label}</td>
                    <td className="p-3">{c.duration_days} يوم</td>
                    <td className="p-3">
                      {c.uses_count} / {c.max_uses}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full border border-[#0f0d0a] text-[10px] ${
                          c.is_active ? "bg-[#ffc900]" : "bg-white text-[#dc341e]"
                        }`}
                      >
                        {c.is_active ? "مفعّل" : "معطّل"}
                      </span>
                    </td>
                    <td className="p-3 flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(c.code);
                          setCopiedCode(c.code);
                          setTimeout(() => setCopiedCode(null), 1500);
                        }}
                        className="p-1.5 rounded-lg border-2 border-[#0f0d0a] bg-white"
                      >
                        {copiedCode === c.code ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() =>
                          api.adminUpdateCode(c.code, { is_active: !c.is_active }).then(loadAll)
                        }
                        className="px-2 py-1 rounded-lg border-2 border-[#0f0d0a] bg-white text-[10px]"
                      >
                        {c.is_active ? "تعطيل" : "تفعيل"}
                      </button>
                      <button
                        onClick={() => api.adminDeleteCode(c.code).then(loadAll)}
                        className="p-1.5 rounded-lg bg-[#dc341e] text-white border-2 border-[#0f0d0a]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: SITE LIMITS & WHATSAPP NUMBERS */}
      {tab === "config" && config && (
        <form onSubmit={handleSaveConfig} className="bg-white comic-panel rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-extrabold mb-1">رصيد النقاط اليومي (مجاني)</label>
              <input
                type="number"
                value={config.free_daily_ai_limit}
                onChange={(e) =>
                  setConfig({ ...config, free_daily_ai_limit: Number(e.target.value) })
                }
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">رصيد النقاط اليومي (Premium)</label>
              <input
                type="number"
                value={config.premium_daily_ai_limit}
                onChange={(e) =>
                  setConfig({ ...config, premium_daily_ai_limit: Number(e.target.value) })
                }
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">دقائق الصوت المباشر يومياً (مجاني)</label>
              <input
                type="number"
                min={0}
                value={config.free_daily_voice_minutes}
                onChange={(e) =>
                  setConfig({ ...config, free_daily_voice_minutes: Number(e.target.value) })
                }
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">دقائق الصوت المباشر يومياً (Premium)</label>
              <input
                type="number"
                min={0}
                value={config.premium_daily_voice_minutes}
                onChange={(e) =>
                  setConfig({ ...config, premium_daily_voice_minutes: Number(e.target.value) })
                }
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">سعر الاشتراك المعروض</label>
              <input
                type="text"
                value={config.premium_price_label}
                onChange={(e) => setConfig({ ...config, premium_price_label: e.target.value })}
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">أقصى عدد ملفات (مجاني)</label>
              <input
                type="number"
                value={config.free_max_files}
                onChange={(e) => setConfig({ ...config, free_max_files: Number(e.target.value) })}
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">أقصى عدد ملفات (Premium)</label>
              <input
                type="number"
                value={config.premium_max_files}
                onChange={(e) =>
                  setConfig({ ...config, premium_max_files: Number(e.target.value) })
                }
                className="w-full rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">حجم الرفع MB (مجاني / Premium)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={config.free_max_upload_mb}
                  onChange={(e) =>
                    setConfig({ ...config, free_max_upload_mb: Number(e.target.value) })
                  }
                  className="w-1/2 rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
                />
                <input
                  type="number"
                  value={config.premium_max_upload_mb}
                  onChange={(e) =>
                    setConfig({ ...config, premium_max_upload_mb: Number(e.target.value) })
                  }
                  className="w-1/2 rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-sm font-bold"
                />
              </div>
            </div>
          </div>

          {/* WhatsApp Numbers Management */}
          <div className="pt-4 border-t-[3px] border-[#0f0d0a] space-y-3">
            <h3 className="text-sm font-extrabold">أرقام الواتساب الظاهرة في فقاعة الدعم والدفع</h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={waLabel}
                onChange={(e) => setWaLabel(e.target.value)}
                placeholder="التسمية (مثال: الدفع والاشتراك - تونس)"
                className="flex-1 rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-xs font-bold"
              />
              <input
                type="text"
                value={waNumber}
                onChange={(e) => setWaNumber(e.target.value)}
                placeholder="+21612345678"
                dir="ltr"
                className="sm:w-48 rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-xs font-bold"
              />
              <button
                type="button"
                onClick={addWhatsAppNumber}
                className="px-4 py-2 rounded-xl bg-[#25D366] border-2 border-[#0f0d0a] text-xs font-extrabold"
              >
                إضافة رقم
              </button>
            </div>

            <div className="space-y-2">
              {(config.whatsapp_numbers || []).map((w, i) => (
                <div
                  key={`${w.number}-${i}`}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a] text-xs font-extrabold"
                >
                  <span>{w.label}</span>
                  <div className="flex items-center gap-3">
                    <span dir="ltr">{w.number}</span>
                    <button
                      type="button"
                      onClick={() => removeWhatsAppNumber(i)}
                      className="text-[#dc341e]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="comic-btn px-6 py-3 rounded-xl bg-[#1e40c9] text-white text-sm font-extrabold inline-flex items-center gap-2"
          >
            {configSaved && <Check className="w-4 h-4" />}
            <span>{configSaved ? "تم حفظ الإعدادات" : "حفظ كل الإعدادات"}</span>
          </button>
        </form>
      )}

      {/* TAB 5: SECURITY & IP ALERTS */}
      {tab === "security" && security && (
        <div className="space-y-6">
          {/* Same-IP Multiple Account Alerts */}
          <div className="bg-white comic-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-[#dc341e]" />
                <h2 className="text-base font-extrabold">
                  تنبيهات تعدد الحسابات من نفس عنوان IP ({security.multi_account_ips.length})
                </h2>
              </div>
              <span className="text-[11px] font-bold text-[#0f0d0a]/70">
                يتم تنبيهك تلقائياً عند تسجيل دخول حسابين أو أكثر من نفس عنوان IP
              </span>
            </div>

            {security.multi_account_ips.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a] text-xs font-bold text-[#0f0d0a]/75">
                لا توجد تنبيهات تعدد حسابات على نفس IP حالياً.
              </div>
            ) : (
              <div className="space-y-3">
                {security.multi_account_ips.map((alert) => (
                  <div
                    key={alert.ip_address}
                    className={`p-4 rounded-xl border-[3px] border-[#0f0d0a] ${
                      alert.is_blocked ? "bg-red-50" : "bg-[#ffc900]/20"
                    } space-y-3`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          dir="ltr"
                          className="px-3 py-1 rounded-lg bg-[#0f0d0a] text-[#ffc900] font-mono text-xs font-extrabold"
                        >
                          {alert.ip_address}
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-[#dc341e] text-white text-[11px] font-extrabold">
                          {alert.account_count} حسابات
                        </span>
                        {alert.is_blocked && (
                          <span className="px-2.5 py-1 rounded-full bg-black text-white text-[11px] font-extrabold">
                            محظور
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {alert.is_blocked ? (
                          <button
                            onClick={async () => {
                              await api.adminUnblockIp(alert.ip_address);
                              loadAll();
                            }}
                            className="comic-btn px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-xs font-extrabold"
                          >
                            إلغاء حظر IP
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={async () => {
                                await api.adminBlockIp({
                                  ip_address: alert.ip_address,
                                  reason: `تعدد الحسابات (${alert.account_count} حسابات من نفس IP)`,
                                  suspend_accounts: false,
                                });
                                loadAll();
                              }}
                              className="comic-btn px-3 py-1.5 rounded-lg bg-[#dc341e] text-white text-xs font-extrabold"
                            >
                              حظر IP فقط
                            </button>
                            <button
                              onClick={async () => {
                                if (!confirm(`حظر ${alert.ip_address} وتعطيل جميع الحسابات المرتبطة به؟`)) return;
                                await api.adminBlockIp({
                                  ip_address: alert.ip_address,
                                  reason: `تعدد الحسابات (${alert.account_count} حسابات من نفس IP)`,
                                  suspend_accounts: true,
                                });
                                loadAll();
                              }}
                              className="comic-btn px-3 py-1.5 rounded-lg bg-[#0f0d0a] text-[#ffc900] text-xs font-extrabold"
                            >
                              حظر IP + تعطيل الحسابات
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {alert.accounts.map((acc) => (
                        <div
                          key={acc.user_id}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border-2 border-[#0f0d0a] text-xs"
                        >
                          <div>
                            <div className="font-extrabold">{acc.name}</div>
                            <div className="text-[11px] text-[#0f0d0a]/70" dir="ltr">
                              {acc.email}
                            </div>
                          </div>
                          <div className="text-left">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                acc.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                              }`}
                            >
                              {acc.is_active ? "نشط" : "معطل"}
                            </span>
                            <div className="text-[10px] font-bold text-[#0f0d0a]/60 mt-0.5">
                              {acc.plan} · {acc.hit_count} دخول
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Manual IP Block + Blocked IPs List */}
          <div className="bg-white comic-panel rounded-xl p-5 space-y-4">
            <h2 className="text-base font-extrabold">حظر عناوين IP ({security.blocked_ips.length})</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!manualBlockIp.trim()) return;
                await api.adminBlockIp({
                  ip_address: manualBlockIp.trim(),
                  reason: manualBlockReason.trim() || "Blocked by administrator",
                });
                setManualBlockIp("");
                loadAll();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={manualBlockIp}
                onChange={(e) => setManualBlockIp(e.target.value)}
                placeholder="مثال: 197.14.22.10"
                dir="ltr"
                className="sm:w-52 rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-xs font-bold"
                required
              />
              <input
                type="text"
                value={manualBlockReason}
                onChange={(e) => setManualBlockReason(e.target.value)}
                placeholder="سبب الحظر"
                className="flex-1 rounded-xl border-2 border-[#0f0d0a] bg-[#f6f1e6] px-3 py-2 text-xs font-bold"
              />
              <button
                type="submit"
                className="comic-btn px-4 py-2 rounded-xl bg-[#dc341e] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>حظر IP</span>
              </button>
            </form>

            {security.blocked_ips.length > 0 && (
              <div className="space-y-2">
                {security.blocked_ips.map((b) => (
                  <div
                    key={b.ip_address}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a] text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span dir="ltr" className="font-mono font-extrabold text-[#dc341e]">
                        {b.ip_address}
                      </span>
                      <span className="font-bold text-[#0f0d0a]/80">{b.reason}</span>
                    </div>
                    <button
                      onClick={async () => {
                        await api.adminUnblockIp(b.ip_address);
                        loadAll();
                      }}
                      className="px-3 py-1 rounded-lg bg-white border-2 border-[#0f0d0a] font-extrabold text-emerald-700"
                    >
                      إلغاء الحظر
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Security Events Log */}
          <div className="bg-white comic-panel rounded-xl p-5 space-y-3">
            <h2 className="text-base font-extrabold">
              سجل الأحداث الأمنية (حقن الأوامر / محاولات التجاوز)
            </h2>
            {security.security_events.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#f6f1e6] border-2 border-[#0f0d0a] text-xs font-bold text-[#0f0d0a]/75">
                لا توجد أحداث أمنية مسجلة بعد.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right border-collapse">
                  <thead>
                    <tr className="bg-[#0f0d0a] text-[#ffc900]">
                      <th className="p-2.5">النوع</th>
                      <th className="p-2.5">الخطورة</th>
                      <th className="p-2.5">المستخدم / IP</th>
                      <th className="p-2.5">التفاصيل</th>
                      <th className="p-2.5">الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {security.security_events.map((ev) => (
                      <tr key={ev.id} className="border-t-2 border-[#0f0d0a]/15">
                        <td className="p-2.5 font-extrabold">{ev.event_type}</td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              ev.severity === "high" || ev.severity === "critical"
                                ? "bg-[#dc341e] text-white"
                                : "bg-[#ffc900] text-[#0f0d0a]"
                            }`}
                          >
                            {ev.severity}
                          </span>
                        </td>
                        <td className="p-2.5" dir="ltr">
                          <div>{ev.user_email || ev.user_id || "-"}</div>
                          <div className="text-[10px] font-mono text-[#0f0d0a]/70">
                            {ev.ip_address || "-"}
                          </div>
                        </td>
                        <td className="p-2.5 max-w-xs truncate font-mono text-[11px]">
                          {JSON.stringify(ev.details)}
                        </td>
                        <td className="p-2.5">
                          {ev.resolved ? (
                            <span className="text-emerald-700 font-extrabold">تمت المعالجة</span>
                          ) : (
                            <button
                              onClick={async () => {
                                await api.adminResolveSecurityEvent(ev.id);
                                loadAll();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#f6f1e6] border border-[#0f0d0a] font-extrabold"
                            >
                              تحديد كمعالج
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
