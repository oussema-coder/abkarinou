import {
  AdminDocument,
  AdminUser,
  AuthUser,
  BillingStatus,
  Conversation,
  DocumentItem,
  GeneratedDocument,
  Project,
  PromoCode,
  SecurityOverview,
  SiteConfig,
  TeacherSettings,
} from "@/types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("ab9arino_token");
}

export function setAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("ab9arino_token", token);
  } else {
    localStorage.removeItem("ab9arino_token");
  }
}

function withTokenQuery(url: string): string {
  const token = getAuthToken();
  if (!token) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}token=${encodeURIComponent(token)}`;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    if (res.status === 401) {
      setAuthToken(null);
    }
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.detail || data.message || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  authConfig: () => apiFetch<{ google_auth_enabled: boolean; google_client_id: string }>("/api/auth/config"),
  googleLogin: (credential: string) =>
    apiFetch<{ access_token: string; user: AuthUser }>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    }),
  me: () => apiFetch<AuthUser & { google_auth_enabled?: boolean }>("/api/auth/me"),

  health: () => apiFetch<{ status: string; model: string; api_key_configured: boolean }>("/api/health"),
  models: () => apiFetch<{ models: string[]; default: string }>("/api/models"),

  // Documents
  listDocuments: (params?: { search?: string; file_type?: string; status?: string; favorite?: boolean; project_id?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.file_type) qs.set("file_type", params.file_type);
    if (params?.status) qs.set("status", params.status);
    if (params?.favorite !== undefined) qs.set("favorite", String(params.favorite));
    if (params?.project_id) qs.set("project_id", params.project_id);
    const q = qs.toString();
    return apiFetch<DocumentItem[]>(`/api/documents${q ? `?${q}` : ""}`);
  },
  uploadDocument: (formData: FormData) =>
    apiFetch<DocumentItem>("/api/documents/upload", { method: "POST", body: formData }),
  updateDocument: (id: string, data: Partial<Pick<DocumentItem, "title" | "subject" | "grade" | "project_id" | "is_favorite">>) =>
    apiFetch<DocumentItem>(`/api/documents/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  reindexDocument: (id: string) =>
    apiFetch<DocumentItem>(`/api/documents/${id}/reindex`, { method: "POST" }),
  deleteDocument: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/documents/${id}`, { method: "DELETE" }),
  downloadDocumentUrl: (id: string) => withTokenQuery(`${API_BASE}/api/documents/${id}/download`),

  // Chat / RAG
  listConversations: (params?: { favorite?: boolean; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.favorite !== undefined) qs.set("favorite", String(params.favorite));
    if (params?.search) qs.set("search", params.search);
    const q = qs.toString();
    return apiFetch<Conversation[]>(`/api/chat/conversations${q ? `?${q}` : ""}`);
  },
  createConversation: (language: string, title?: string) =>
    apiFetch<Conversation>(`/api/chat/conversations?language=${encodeURIComponent(language)}${title ? `&title=${encodeURIComponent(title)}` : ""}`, {
      method: "POST",
    }),
  getConversation: (id: string) => apiFetch<Conversation>(`/api/chat/conversations/${id}`),
  updateConversation: (id: string, data: Partial<Pick<Conversation, "title" | "is_favorite" | "selected_document_ids">>) =>
    apiFetch<Conversation>(`/api/chat/conversations/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteConversation: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/chat/conversations/${id}`, { method: "DELETE" }),

  // Document Generator
  generateDocument: (payload: Record<string, unknown>) =>
    apiFetch<GeneratedDocument>("/api/generator/generate", { method: "POST", body: JSON.stringify(payload) }),
  listGeneratedDocuments: (params?: { search?: string; doc_type?: string; favorite?: boolean; project_id?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.doc_type) qs.set("doc_type", params.doc_type);
    if (params?.favorite !== undefined) qs.set("favorite", String(params.favorite));
    if (params?.project_id) qs.set("project_id", params.project_id);
    const q = qs.toString();
    return apiFetch<GeneratedDocument[]>(`/api/generator/documents${q ? `?${q}` : ""}`);
  },
  getGeneratedDocument: (id: string) => apiFetch<GeneratedDocument>(`/api/generator/documents/${id}`),
  updateGeneratedDocument: (id: string, data: Partial<Pick<GeneratedDocument, "title" | "content" | "answer_key" | "is_favorite" | "project_id">>) =>
    apiFetch<GeneratedDocument>(`/api/generator/documents/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  duplicateGeneratedDocument: (id: string) =>
    apiFetch<GeneratedDocument>(`/api/generator/documents/${id}/duplicate`, { method: "POST" }),
  deleteGeneratedDocument: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/generator/documents/${id}`, { method: "DELETE" }),
  exportDocxUrl: (id: string) => withTokenQuery(`${API_BASE}/api/generator/documents/${id}/export/docx`),
  exportPdfUrl: (id: string) => withTokenQuery(`${API_BASE}/api/generator/documents/${id}/export/pdf`),

  // Projects
  listProjects: () => apiFetch<Project[]>("/api/projects"),
  createProject: (data: { name: string; description?: string; subject?: string; grade?: string; color?: string }) =>
    apiFetch<Project>("/api/projects", { method: "POST", body: JSON.stringify(data) }),
  updateProject: (id: string, data: Partial<Project>) =>
    apiFetch<Project>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteProject: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/projects/${id}`, { method: "DELETE" }),

  // Settings
  getSettings: () => apiFetch<TeacherSettings>("/api/settings"),
  updateSettings: (data: Partial<TeacherSettings>) =>
    apiFetch<TeacherSettings>("/api/settings", { method: "PATCH", body: JSON.stringify(data) }),

  // Billing & Public Config
  publicBillingConfig: () => apiFetch<SiteConfig>("/api/billing/public-config"),
  billingStatus: () => apiFetch<BillingStatus>("/api/billing/status"),
  redeemCode: (code: string) =>
    apiFetch<{ redeemed: boolean; offer_label: string; duration_days: number; plan: string; premium_expires_at: string }>(
      "/api/billing/redeem",
      { method: "POST", body: JSON.stringify({ code }) }
    ),

  // Admin
  adminStats: () =>
    apiFetch<{
      total_users: number;
      premium_users: number;
      total_documents: number;
      total_generated: number;
      total_storage_bytes: number;
      total_ai_requests: number;
    }>("/api/admin/stats"),
  adminUsers: () => apiFetch<AdminUser[]>("/api/admin/users"),
  adminUpdateUser: (id: string, data: Record<string, unknown>) =>
    apiFetch<{ updated: boolean }>(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  adminDeleteUser: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/users/${id}`, { method: "DELETE" }),
  adminDocuments: () => apiFetch<AdminDocument[]>("/api/admin/documents"),
  adminDeleteDocument: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/documents/${id}`, { method: "DELETE" }),
  adminGetConfig: () => apiFetch<SiteConfig>("/api/admin/config"),
  adminUpdateConfig: (data: Partial<SiteConfig>) =>
    apiFetch<SiteConfig>("/api/admin/config", { method: "PATCH", body: JSON.stringify(data) }),
  adminListCodes: () => apiFetch<PromoCode[]>("/api/admin/codes"),
  adminCreateCode: (data: { offer_label: string; duration_days: number; max_uses: number }) =>
    apiFetch<PromoCode>("/api/admin/codes", { method: "POST", body: JSON.stringify(data) }),
  adminUpdateCode: (code: string, data: Partial<PromoCode>) =>
    apiFetch<{ updated: boolean }>(`/api/admin/codes/${code}`, { method: "PATCH", body: JSON.stringify(data) }),
  adminDeleteCode: (code: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/codes/${code}`, { method: "DELETE" }),
  adminSecurityOverview: () => apiFetch<SecurityOverview>("/api/admin/security/overview"),
  adminBlockIp: (data: { ip_address: string; reason: string; suspend_accounts?: boolean }) =>
    apiFetch<{ blocked: boolean; ip_address: string; suspended_accounts: number }>(
      "/api/admin/security/block-ip",
      { method: "POST", body: JSON.stringify(data) }
    ),
  adminUnblockIp: (ip: string) =>
    apiFetch<{ unblocked: boolean }>(`/api/admin/security/block-ip/${encodeURIComponent(ip)}`, {
      method: "DELETE",
    }),
  adminResolveSecurityEvent: (id: string) =>
    apiFetch<{ resolved: boolean }>(`/api/admin/security/events/${id}/resolve`, {
      method: "POST",
    }),
};
