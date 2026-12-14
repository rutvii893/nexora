import React from 'react'
import { BookOpen } from 'lucide-react'
import { RevisionNotes } from '@/types/study'

interface RevisionNotesPanelProps {
  notes: RevisionNotes[]
}

export const RevisionNotesPanel: React.FC<RevisionNotesPanelProps> = ({ notes }) => {
  if (notes.length === 0) {
    return (
      <div className="p-8 rounded-xl bg-[#0D111D] border border-[#1F293D] text-center text-sm text-slate-400">
        No revision notes generated yet. Select notes or documents above and click Generate Revision Notes.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {notes.map((item) => (
        <div key={item.id} className="p-5 rounded-xl bg-[#0D111D] border border-[#1F293D] space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-violet-400" />
            <h3 className="text-base font-bold text-white">{item.title}</h3>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">{item.summary}</p>

          {item.definitions.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Key Definitions</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {item.definitions.map((d, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-[#070913] border border-[#1F293D] text-xs">
                    <span className="font-semibold text-violet-300">{d.term}: </span>
                    <span className="text-slate-300">{d.definition}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {item.key_concepts.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Key Concepts</h4>
              <div className="flex flex-wrap gap-1.5">
                {item.key_concepts.map((concept, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-md text-xs bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                  >
                    {concept}
                  </span>
                ))}
              </div>
            </div>
          )}

          {item.important_points.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Important Points</h4>
              <ul className="list-disc list-inside space-y-1 text-xs text-slate-300">
                {item.important_points.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
