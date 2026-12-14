export type FlashcardStatus = 'new' | 'known' | 'needs_revision'
export type QuizDifficulty = 'easy' | 'medium' | 'hard'

export interface Flashcard {
  id: string
  workspace_id: string
  source_type: string
  source_id?: string | null
  source_title?: string | null
  question: string
  answer: string
  status: FlashcardStatus
  review_count: number
  last_reviewed_at?: string | null
  created_at: string
  updated_at: string
}

export interface QuizQuestion {
  id: string
  question: string
  options: string[]
  correct_index: number
  explanation: string
  source_title?: string | null
}

export interface QuizAttempt {
  id: string
  workspace_id: string
  difficulty: QuizDifficulty
  score: number
  total_questions: number
  percentage: number
  created_at: string
}

export interface DefinitionItem {
  term: string
  definition: string
}

export interface RevisionNotes {
  id: string
  workspace_id: string
  title: string
  source_ids: string[]
  summary: string
  definitions: DefinitionItem[]
  key_concepts: string[]
  important_points: string[]
  created_at: string
}

export interface LearningProgress {
  total_flashcards: number
  cards_reviewed: number
  cards_known: number
  cards_needing_revision: number
  quiz_attempts: number
  average_quiz_score: number
  revision_notes_count: number
}
