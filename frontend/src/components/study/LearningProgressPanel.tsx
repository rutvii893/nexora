import React from 'react'
import { Layers, CheckCircle2, RotateCcw, Trophy, FileCheck2 } from 'lucide-react'
import { LearningProgress } from '@/types/study'

interface LearningProgressPanelProps {
  progress: LearningProgress | null
}

export const LearningProgressPanel: React.FC<LearningProgressPanelProps> = ({ progress }) => {
  const stats = [
    {
      label: 'Total Flashcards',
      value: progress?.total_flashcards ?? 0,
      icon: Layers,
      accent: 'text-indigo-400',
    },
    {
      label: 'Cards Reviewed',
      value: progress?.cards_reviewed ?? 0,
      icon: CheckCircle2,
      accent: 'text-emerald-400',
    },
    {
      label: 'Need Revision',
      value: progress?.cards_needing_revision ?? 0,
      icon: RotateCcw,
      accent: 'text-amber-400',
    },
    {
      label: 'Quiz Attempts',
      value: progress?.quiz_attempts ?? 0,
      icon: FileCheck2,
      accent: 'text-cyan-400',
    },
    {
      label: 'Avg Quiz Score',
      value: `${progress?.average_quiz_score ?? 0}%`,
      icon: Trophy,
      accent: 'text-violet-400',
    },
  ]

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {stats.map(({ label, value, icon: Icon, accent }) => (
        <div
          key={label}
          className="p-3.5 rounded-xl bg-[#0D111D] border border-[#1F293D] flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{label}</span>
            <Icon className={`w-4 h-4 ${accent}`} />
          </div>
          <div className="text-xl font-bold text-white">{value}</div>
        </div>
      ))}
    </div>
  )
}
