import React, { useState } from 'react'
import { Check, RotateCcw, Trash2, Eye, EyeOff } from 'lucide-react'
import { Flashcard, FlashcardStatus } from '@/types/study'

interface FlashcardsPanelProps {
  flashcards: Flashcard[]
  onUpdateStatus: (id: string, status: FlashcardStatus) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export const FlashcardsPanel: React.FC<FlashcardsPanelProps> = ({
  flashcards,
  onUpdateStatus,
  onDelete,
}) => {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({})

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  if (flashcards.length === 0) {
    return (
      <div className="p-8 rounded-xl bg-[#0D111D] border border-[#1F293D] text-center text-sm text-slate-400">
        No flashcards yet. Select notes or documents above and click Generate Flashcards.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {flashcards.map((card) => {
        const revealed = !!revealedIds[card.id]
        const statusBadge =
          card.status === 'known'
            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
            : card.status === 'needs_revision'
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              : 'bg-slate-500/15 text-slate-300 border-slate-500/30'

        return (
          <div
            key={card.id}
            className="p-4 rounded-xl bg-[#0D111D] border border-[#1F293D] flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusBadge}`}>
                  {card.status === 'needs_revision' ? 'Needs Revision' : card.status === 'known' ? 'Known' : 'New'}
                </span>
                {card.source_title && (
                  <span className="text-[11px] text-slate-500 truncate max-w-[180px]">
                    {card.source_title}
                  </span>
                )}
              </div>
              <h4 className="text-sm font-semibold text-white">{card.question}</h4>
              {revealed && (
                <p className="text-xs text-slate-300 bg-[#070913] p-3 rounded-lg border border-[#1F293D] leading-relaxed">
                  {card.answer}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1F293D]">
              <button
                type="button"
                onClick={() => toggleReveal(card.id)}
                className="flex items-center gap-1.5 text-xs text-violet-300 hover:text-violet-200 font-medium"
              >
                {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {revealed ? 'Hide Answer' : 'Show Answer'}
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStatus(card.id, 'known')}
                  title="Mark as Known"
                  className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStatus(card.id, 'needs_revision')}
                  title="Needs Revision"
                  className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(card.id)}
                  title="Delete Flashcard"
                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
