import React from 'react'
import { Search, ZoomIn, ZoomOut, RotateCcw, FileText, FolderArchive, Hash } from 'lucide-react'
import { GraphNodeType } from '@/types/graph'

interface GraphControlsProps {
  search: string
  onSearchChange: (val: string) => void
  selectedTypes: GraphNodeType[]
  onToggleType: (type: GraphNodeType) => void
  availableTags: string[]
  selectedTag: string | null
  onSelectTag: (tag: string | null) => void
  onZoomIn: () => void
  onZoomOut: () => void
  onResetView: () => void
}

const TYPE_OPTIONS: { type: GraphNodeType; label: string; icon: React.FC<{ className?: string }>; activeClass: string }[] = [
  {
    type: 'note',
    label: 'Notes',
    icon: FileText,
    activeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  },
  {
    type: 'document',
    label: 'Documents',
    icon: FolderArchive,
    activeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  },
  {
    type: 'concept',
    label: 'Concepts',
    icon: Hash,
    activeClass: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  },
]

export const GraphControls: React.FC<GraphControlsProps> = ({
  search,
  onSearchChange,
  selectedTypes,
  onToggleType,
  availableTags,
  selectedTag,
  onSelectTag,
  onZoomIn,
  onZoomOut,
  onResetView,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#0D111D] border border-[#1F293D]">
      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search nodes..."
            aria-label="Search graph nodes"
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg bg-[#070913] border border-[#1F293D] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {TYPE_OPTIONS.map(({ type, label, icon: Icon, activeClass }) => {
            const active = selectedTypes.includes(type)
            return (
              <button
                key={type}
                type="button"
                onClick={() => onToggleType(type)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? activeClass
                    : 'bg-[#070913] text-slate-400 border-[#1F293D] hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            )
          })}
        </div>

        {availableTags.length > 0 && (
          <select
            value={selectedTag || ''}
            onChange={(e) => onSelectTag(e.target.value || null)}
            aria-label="Filter by tag"
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[#070913] border border-[#1F293D] text-slate-200 focus:outline-none focus:border-violet-500"
          >
            <option value="">All Tags</option>
            {availableTags.map((tag) => (
              <option key={tag} value={tag}>
                #{tag}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onZoomIn}
          title="Zoom in"
          aria-label="Zoom in"
          className="p-1.5 rounded-lg bg-[#070913] border border-[#1F293D] text-slate-300 hover:text-white hover:border-violet-500/50 transition-colors"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom out"
          aria-label="Zoom out"
          className="p-1.5 rounded-lg bg-[#070913] border border-[#1F293D] text-slate-300 hover:text-white hover:border-violet-500/50 transition-colors"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onResetView}
          title="Reset view"
          aria-label="Reset view"
          className="p-1.5 rounded-lg bg-[#070913] border border-[#1F293D] text-slate-300 hover:text-white hover:border-violet-500/50 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
