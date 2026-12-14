import React, { useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { QuizAttempt, QuizQuestion } from '@/types/study'

interface QuizPanelProps {
  questions: QuizQuestion[]
  history: QuizAttempt[]
  onSubmitQuiz: (answers: number[]) => Promise<QuizAttempt | null>
}

export const QuizPanel: React.FC<QuizPanelProps> = ({
  questions,
  history,
  onSubmitQuiz,
}) => {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submittedAttempt, setSubmittedAttempt] = useState<QuizAttempt | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSelect = (qIdx: number, optIdx: number) => {
    if (submittedAttempt) return
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
  }

  const handleSubmit = async () => {
    if (questions.length === 0) return
    setSubmitting(true)
    const answerList = questions.map((_, idx) => answers[idx] ?? -1)
    const result = await onSubmitQuiz(answerList)
    if (result) {
      setSubmittedAttempt(result)
    }
    setSubmitting(false)
  }

  return (
    <div className="space-y-6">
      {questions.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#0D111D] border border-[#1F293D] text-center text-sm text-slate-400">
          Select notes or documents above and click Generate Quiz to start a practice test.
        </div>
      ) : (
        <div className="space-y-4">
          {submittedAttempt && (
            <div className="p-4 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-between">
              <div className="text-sm font-semibold text-white">
                Score: {submittedAttempt.score} / {submittedAttempt.total_questions} ({submittedAttempt.percentage}%)
              </div>
              <span className="text-xs uppercase tracking-wider text-violet-300 font-semibold">
                {submittedAttempt.difficulty}
              </span>
            </div>
          )}

          {questions.map((q, qIdx) => {
            const chosen = answers[qIdx]
            return (
              <div key={q.id} className="p-4 rounded-xl bg-[#0D111D] border border-[#1F293D] space-y-3">
                <div className="text-sm font-semibold text-white">
                  {qIdx + 1}. {q.question}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = chosen === optIdx
                    const isCorrect = q.correct_index === optIdx
                    let btnClass = 'bg-[#070913] border-[#1F293D] text-slate-300 hover:border-violet-500/50'
                    if (submittedAttempt) {
                      if (isCorrect) {
                        btnClass = 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                      } else if (isSelected) {
                        btnClass = 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                      }
                    } else if (isSelected) {
                      btnClass = 'bg-violet-600/20 border-violet-500 text-white'
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleSelect(qIdx, optIdx)}
                        className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 ${btnClass}`}
                      >
                        <span>{opt}</span>
                        {submittedAttempt && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                        {submittedAttempt && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-400 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
                {submittedAttempt && q.explanation && (
                  <p className="text-xs text-slate-400 bg-[#070913] p-2.5 rounded-lg border border-[#1F293D]">
                    {q.explanation}
                  </p>
                )}
              </div>
            )
          })}

          {!submittedAttempt && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz'}
            </button>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="p-4 rounded-xl bg-[#0D111D] border border-[#1F293D] space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Recent Quiz Attempts</h4>
          <div className="space-y-1.5">
            {history.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#070913] border border-[#1F293D]"
              >
                <span className="capitalize text-slate-300">{item.difficulty} Quiz</span>
                <span className="font-semibold text-violet-300">
                  {item.score}/{item.total_questions} ({item.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
