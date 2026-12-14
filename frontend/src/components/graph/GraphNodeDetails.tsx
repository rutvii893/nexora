import React from 'react'
import { useNavigate } from 'react-router-dom'
import { X, ExternalLink, FileText, FolderArchive, Hash, Link2 } from 'lucide-react'
import { GraphEdge, GraphNode } from '@/types/graph'

interface GraphNodeDetailsProps {
  node: GraphNode | null
  allNodes: GraphNode[]
  edges: GraphEdge[]
  onSelectNode: (node: GraphNode) => void
  onClose: () => void
}

export const GraphNodeDetails: React.FC<GraphNodeDetailsProps> = ({
  node,
  allNodes,
  edges,
  onSelectNode,
  onClose,
}) => {
  const navigate = useNavigate()

  if (!node) return null

  const connectedEdges = edges.filter((e) => e.source === node.id || e.target === node.id)
  const neighborIds = new Set(
    connectedEdges.map((e) => (e.source === node.id ? e.target : e.source))
  )
  const neighbors = allNodes.filter((n) => neighborIds.has(n.id))

  const handleOpenOriginal = () => {
    if (node.type === 'note') {
      navigate(`/notes?noteId=${encodeURIComponent(node.entity_id)}`)
    } else if (node.type === 'document') {
      navigate(`/documents?docId=${encodeURIComponent(node.entity_id)}`)
    }
  }

  const TypeIcon =
    node.type === 'note' ? FileText : node.type === 'document' ? FolderArchive : Hash

  const badgeStyle =
    node.type === 'note'
      ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
      : node.type === 'document'
        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
        : 'bg-violet-500/15 text-violet-300 border-violet-500/30'

  return (
    <aside className="w-full lg:w-80 shrink-0 rounded-xl bg-[#0D111D] border border-[#1F293D] p-4 flex flex-col gap-4 max-h-[600px] overflow-y-auto">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badgeStyle}`}>
            <TypeIcon className="w-3.5 h-3.5" />
            {node.type.charAt(0).toUpperCase() + node.type.slice(1)}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close node details"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div>
        <h3 className="text-base font-bold text-white break-words">{node.label}</h3>
        {node.subtitle && (
          <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{node.subtitle}</p>
        )}
      </div>

      {node.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {node.tags.map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-violet-500/10 text-violet-300 border border-violet-500/20"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {(node.type === 'note' || node.type === 'document') && (
        <button
          type="button"
          onClick={handleOpenOriginal}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open {node.type === 'note' ? 'Note' : 'Document'}
        </button>
      )}

      <div className="border-t border-[#1F293D] pt-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
          <Link2 className="w-3.5 h-3.5 text-violet-400" />
          Connected Nodes ({neighbors.length})
        </div>
        {neighbors.length === 0 ? (
          <p className="text-xs text-slate-500">No direct connections yet.</p>
        ) : (
          <div className="space-y-1.5">
            {neighbors.map((neighbor) => (
              <button
                key={neighbor.id}
                type="button"
                onClick={() => onSelectNode(neighbor)}
                className="w-full text-left px-2.5 py-2 rounded-lg bg-[#070913] hover:bg-[#131A2C] border border-[#1F293D] transition-colors flex items-center justify-between gap-2"
              >
                <span className="text-xs text-slate-200 truncate">{neighbor.label}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 shrink-0">
                  {neighbor.type}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
