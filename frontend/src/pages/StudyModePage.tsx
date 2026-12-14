import React, { useCallback, useEffect, useState } from 'react'
import { GraduationCap, Sparkles, Loader2, AlertCircle } from 'lucide-react'
import { useWorkspace } from '@/context/WorkspaceContext'
import { api } from '@/lib/api-client'
import {
  Flashcard,
  FlashcardStatus,
  LearningProgress,
  QuizAttempt,
  QuizDifficulty,
  QuizQuestion,
  RevisionNotes,
} from '@/types/study'
import { LearningProgressPanel } from '@/components/study/LearningProgressPanel'
import { FlashcardsPanel } from '@/components/study/FlashcardsPanel'
import { QuizPanel } from '@/components/study/QuizPanel'
import { RevisionNotesPanel } from '@/components/study/RevisionNotesPanel'

interface SimpleItem {
  id: string
  title: string
}

type StudyTab = 'flashcards' | 'quiz' | 'revision'

export const StudyModePage: React.FC = () => {
  const { currentWorkspace } = useWorkspace()
  const [activeTab, setActiveTab] = useState<StudyTab>('flashcards')

  const [notesList, setNotesList] = useState<SimpleItem[]>([])
  const [docsList, setDocsList] = useState<SimpleItem[]>([])
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([])
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([])
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium')

  const [flashcards, setFlashcards] = useState<Flashcard[]>([])
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([])
  const [quizHistory, setQuizHistory] = useState<QuizAttempt[]>([])
  const [revisionNotes, setRevisionNotes] = useState<RevisionNotes[]>([])
  const [progress, setProgress] = useState<LearningProgress | null>(null)

  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadStudyData = useCallback(async () => {
    if (!currentWorkspace) return
    const wsId = currentWorkspace.id
    const [notesRes, docsRes, cardsRes, histRes, revRes, progRes] = await Promise.all([
      api.get<SimpleItem[]>(`/workspaces/${wsId}/notes`),
      api.get<SimpleItem[]>(`/workspaces/${wsId}/documents`),
      api.get<Flashcard[]>(`/workspaces/${wsId}/study/flashcards`),
      api.get<QuizAttempt[]>(`/workspaces/${wsId}/study/quizzes/history`),
      api.get<RevisionNotes[]>(`/workspaces/${wsId}/study/revision-notes`),
      api.get<LearningProgress>(`/workspaces/${wsId}/study/progress`),
    ])

    if (notesRes.success && notesRes.data) setNotesList(notesRes.data)
    if (docsRes.success && docsRes.data) setDocsList(docsRes.data)
    if (cardsRes.success && cardsRes.data) setFlashcards(cardsRes.data)
    if (histRes.success && histRes.data) setQuizHistory(histRes.data)
    if (revRes.success && revRes.data) setRevisionNotes(revRes.data)
    if (progRes.success && progRes.data) setProgress(progRes.data)
  }, [currentWorkspace])

  useEffect(() => {
    loadStudyData()
  }, [loadStudyData])

  const toggleSelection = (id: string, list: string[], setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  }

  const handleGenerate = async () => {
    if (!currentWorkspace) return
    if (selectedNoteIds.length === 0 && selectedDocIds.length === 0) {
      setError('Select at least one note or document first.')
      return
    }
    setGenerating(true)
    setError(null)
    const wsId = currentWorkspace.id

    try {
      if (activeTab === 'flashcards') {
        const res = await api.post<Flashcard[]>(`/workspaces/${wsId}/study/flashcards/generate`, {
          note_ids: selectedNoteIds,
          document_ids: selectedDocIds,
          count: 6,
        })
        if (res.success && res.data) {
          setFlashcards((prev) => [...res.data!, ...prev])
          await loadStudyData()
        } else {
          setError(res.error?.message || 'Failed to generate flashcards.')
        }
      } else if (activeTab === 'quiz') {
        const res = await api.post<QuizQuestion[]>(`/workspaces/${wsId}/study/quizzes/generate`, {
          note_ids: selectedNoteIds,
          document_ids: selectedDocIds,
          difficulty,
          count: 5,
        })
        if (res.success && res.data) {
          setQuizQuestions(res.data)
        } else {
          setError(res.error?.message || 'Failed to generate quiz.')
        }
      } else {
        const res = await api.post<RevisionNotes>(`/workspaces/${wsId}/study/revision-notes/generate`, {
          note_ids: selectedNoteIds,
          document_ids: selectedDocIds,
        })
        if (res.success && res.data) {
          setRevisionNotes((prev) => [res.data!, ...prev])
          await loadStudyData()
        } else {
          setError(res.error?.message || 'Failed to generate revision notes.')
        }
      }
    } catch {
      setError('Network error while generating study material.')
    } finally {
      setGenerating(false)
    }
  }

  const handleUpdateFlashcardStatus = async (id: string, status: FlashcardStatus) => {
    if (!currentWorkspace) return
    const res = await api.put<Flashcard>(`/workspaces/${currentWorkspace.id}/study/flashcards/${id}`, { status })
    if (res.success && res.data) {
      const updated = res.data
      setFlashcards((prev) => prev.map((c) => (c.id === id ? updated : c)))
      await loadStudyData()
    }
  }

  const handleDeleteFlashcard = async (id: string) => {
    if (!currentWorkspace) return
    const res = await api.delete<boolean>(`/workspaces/${currentWorkspace.id}/study/flashcards/${id}`)
    if (res.success) {
      setFlashcards((prev) => prev.filter((c) => c.id !== id))
      await loadStudyData()
    }
  }

  const handleSubmitQuiz = async (answers: number[]): Promise<QuizAttempt | null> => {
    if (!currentWorkspace) return null
    const res = await api.post<QuizAttempt>(`/workspaces/${currentWorkspace.id}/study/quizzes/submit`, {
      difficulty,
      source_ids: [...selectedNoteIds, ...selectedDocIds],
      questions: quizQuestions,
      answers,
    })
    if (res.success && res.data) {
      await loadStudyData()
      return res.data
    }
    setError(res.error?.message || 'Failed to submit quiz.')
    return null
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
          <GraduationCap className="w-6 h-6 text-violet-400" />
          AI Study Mode
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Turn your workspace notes and documents into flashcards, quizzes, and revision notes.
        </p>
      </div>

      <LearningProgressPanel progress={progress} />

      {/* Source Selector & Generator */}
      <div className="p-4 rounded-xl bg-[#0D111D] border border-[#1F293D] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2">Select Notes ({selectedNoteIds.length})</div>
            <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
              {notesList.map((n) => (
                <label key={n.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedNoteIds.includes(n.id)}
                    onChange={() => toggleSelection(n.id, selectedNoteIds, setSelectedNoteIds)}
                    className="accent-violet-500"
                  />
                  <span className="truncate">{n.title}</span>
                </label>
              ))}
              {notesList.length === 0 && <span className="text-xs text-slate-500">No notes available.</span>}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2">Select Documents ({selectedDocIds.length})</div>
            <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
              {docsList.map((d) => (
                <label key={d.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedDocIds.includes(d.id)}
                    onChange={() => toggleSelection(d.id, selectedDocIds, setSelectedDocIds)}
                    className="accent-violet-500"
                  />
                  <span className="truncate">{d.title}</span>
                </label>
              ))}
              {docsList.length === 0 && <span className="text-xs text-slate-500">No documents available.</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#1F293D]">
          <div className="flex items-center gap-2">
            {(['flashcards', 'quiz', 'revision'] as StudyTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === tab
                    ? 'bg-violet-600 text-white'
                    : 'bg-[#070913] text-slate-400 hover:text-white border border-[#1F293D]'
                }`}
              >
                {tab === 'flashcards' ? 'Flashcards' : tab === 'quiz' ? 'Quiz Generator' : 'Revision Notes'}
              </button>
            ))}

            {activeTab === 'quiz' && (
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
                aria-label="Quiz difficulty"
                className="px-2.5 py-1.5 rounded-lg text-xs bg-[#070913] border border-[#1F293D] text-slate-200"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            )}
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating
              ? 'Generating...'
              : activeTab === 'flashcards'
                ? 'Generate Flashcards'
                : activeTab === 'quiz'
                  ? 'Generate Quiz'
                  : 'Generate Revision Notes'}
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 px-3 py-2 rounded-lg">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {activeTab === 'flashcards' && (
        <FlashcardsPanel
          flashcards={flashcards}
          onUpdateStatus={handleUpdateFlashcardStatus}
          onDelete={handleDeleteFlashcard}
        />
      )}

      {activeTab === 'quiz' && (
        <QuizPanel
          questions={quizQuestions}
          history={quizHistory}
          onSubmitQuiz={handleSubmitQuiz}
        />
      )}

      {activeTab === 'revision' && <RevisionNotesPanel notes={revisionNotes} />}
    </div>
  )
}
