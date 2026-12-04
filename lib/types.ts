export interface Source {
  source: string
  page: number | null
  excerpt: string
  score: number | null
}

export interface Message {
  id?: string
  role: 'user' | 'assistant'
  content: string
  created_at?: string
  sources?: Source[] | null
  feedback?: 1 | -1 | null
}

export interface ChatSession {
  id: string
  user_id?: string
  session_id?: string
  title: string
  created_at: string
  updated_at?: string
}