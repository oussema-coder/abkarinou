export type Lang = "ar" | "fr" | "en";

export interface SourceCitation {
  document_id: string;
  document_title: string;
  page_number?: number | null;
  chunk_index: number;
  snippet: string;
  score: number;
}

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface DocumentItem {
  id: string;
  title: string;
  filename: string;
  file_type: string;
  file_size: number;
  status: "pending" | "processing" | "indexed" | "failed";
  error_message?: string | null;
  chunk_count: number;
  page_count: number;
  extracted_preview?: string | null;
  subject?: string | null;
  grade?: string | null;
  project_id?: string | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  sources: SourceCitation[];
  token_usage?: TokenUsage | null;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  language: Lang;
  selected_document_ids: string[];
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
  messages?: ChatMessage[];
}

export interface GeneratedDocument {
  id: string;
  title: string;
  doc_type: string;
  subject: string;
  grade: string;
  language: Lang;
  difficulty: string;
  prompt: string;
  content: string;
  answer_key?: string | null;
  metadata: Record<string, unknown>;
  project_id?: string | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string | null;
  subject?: string | null;
  grade?: string | null;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface TeacherSettings {
  interface_language: Lang;
  dark_mode: boolean;
  default_grade: string;
  default_subject: string;
  grade_system: "tunisian" | "standard";
  preferred_model: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
  is_admin?: boolean;
  plan?: "free" | "premium";
}

export interface WhatsAppNumber {
  label: string;
  number: string;
}

export interface BillingStatus {
  plan: "free" | "premium";
  is_admin: boolean;
  ai_requests_today: number;
  daily_ai_limit: number;
  credits_used_today: number;
  daily_credit_limit: number;
  voice_seconds_today: number;
  daily_voice_minutes: number;
  tokens_today: number;
  tokens_total: number;
  files_count: number;
  max_files: number;
  max_upload_mb: number;
  premium_expires_at?: string | null;
}

export interface SiteConfig {
  free_daily_ai_limit: number;
  premium_daily_ai_limit: number;
  free_daily_voice_minutes: number;
  premium_daily_voice_minutes: number;
  free_max_files: number;
  premium_max_files: number;
  free_max_upload_mb: number;
  premium_max_upload_mb: number;
  premium_price_label: string;
  whatsapp_numbers: WhatsAppNumber[];
}

export interface PromoCode {
  code: string;
  offer_label: string;
  duration_days: number;
  max_uses: number;
  uses_count: number;
  is_active: boolean;
  created_at: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  picture?: string | null;
  plan: "free" | "premium";
  premium_expires_at?: string | null;
  is_active: boolean;
  is_admin: boolean;
  ai_requests_today: number;
  ai_requests_total: number;
  tokens_today: number;
  tokens_total: number;
  credits_used_today: number;
  credits_used_total: number;
  voice_seconds_today?: number;
  voice_seconds_total?: number;
  doc_count: number;
  storage_bytes: number;
  created_at: string;
  last_login_at: string;
}

export interface AdminDocument {
  id: string;
  user_id: string;
  owner_email: string;
  title: string;
  filename: string;
  file_type: string;
  file_size: number;
  status: string;
  chunk_count: number;
  page_count: number;
  created_at: string;
}

export interface MultiAccountIpAlert {
  ip_address: string;
  account_count: number;
  total_hits: number;
  last_seen_at: string | null;
  is_blocked: boolean;
  accounts: {
    user_id: string;
    email: string;
    name: string;
    plan: string;
    is_active: boolean;
    is_admin: boolean;
    hit_count: number;
    last_seen_at: string | null;
  }[];
}

export interface BlockedIpEntry {
  ip_address: string;
  reason: string;
  blocked_by: string | null;
  blocked_at: string;
}

export interface SecurityEventEntry {
  id: string;
  event_type: string;
  severity: string;
  user_id: string | null;
  user_email: string | null;
  ip_address: string | null;
  details: Record<string, unknown>;
  resolved: boolean;
  created_at: string;
}

export interface SecurityOverview {
  multi_account_ips: MultiAccountIpAlert[];
  blocked_ips: BlockedIpEntry[];
  security_events: SecurityEventEntry[];
}
