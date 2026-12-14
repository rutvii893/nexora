export interface User {
  id: string
  email: string
  full_name?: string
  avatar_url?: string
  role?: string
}

export type WorkspaceRole = 'owner' | 'admin' | 'member'

export interface Workspace {
  id: string
  name: string
  slug: string
  description?: string
  owner_id: string
  is_personal: boolean
  member_role?: WorkspaceRole
  member_count?: number
  document_count?: number
  note_count?: number
  created_at: string
  updated_at: string
}

export interface WorkspaceMember {
  id: string
  workspace_id: string
  user_id: string
  role: WorkspaceRole
  email?: string
  full_name?: string
  avatar_url?: string
  joined_at: string
}

export interface Tag {
  id: string
  workspace_id: string
  name: string
  color?: string
  created_at: string
}

export interface Note {
  id: string
  workspace_id: string
  author_id: string
  title: string
  content_markdown: string
  content_plain: string
  is_pinned: boolean
  is_archived: boolean
  tags: Tag[]
  created_at: string
  updated_at: string
}

export type DocumentStatus = 'uploaded' | 'processing' | 'indexed' | 'failed'

export interface DocumentItem {
  id: string
  workspace_id: string
  uploaded_by?: string
  title: string
  file_name: string
  file_type: string
  file_size_bytes: number
  storage_path: string
  status: DocumentStatus
  error_message?: string
  chunk_count: number
  metadata?: Record<string, any>
  created_at: string
  updated_at: string
}

export interface Citation {
  id: string
  document_id?: string
  document_title?: string
  chunk_index?: number
  snippet: string
  similarity: number
}

export interface ChatMessage {
  id: string
  sender: 'user' | 'assistant' | 'system'
  content: string
  citations?: Citation[]
  created_at: string
}

export interface SearchResultItem {
  id: string
  entity_type: 'note' | 'document' | 'chunk'
  title: string
  snippet: string
  score: number
  created_at?: string
  url?: string
}

export interface SearchResponse {
  query: string
  mode: string
  total_results: number
  results: SearchResultItem[]
}

export interface SummarizeResponse {
  title: string
  summary: string
  key_points: string[]
  flashcards?: Array<{ question: string; answer: string }>
}

export interface ApiResponse<T> {
  success: boolean
  message?: string
  data?: T
  error?: {
    code: string
    message: string
  }
}
