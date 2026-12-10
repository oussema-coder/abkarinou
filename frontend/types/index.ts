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
}
