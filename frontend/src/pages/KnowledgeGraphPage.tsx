import React, { useEffect, useState } from 'react'
import { Network, AlertCircle, Loader2 } from 'lucide-react'
import { useWorkspace } from '@/context/WorkspaceContext'
import { api } from '@/lib/api-client'
import { GraphData, GraphNode, GraphNodeType } from '@/types/graph'
import { GraphControls } from '@/components/graph/GraphControls'
import { GraphCanvas } from '@/components/graph/GraphCanvas'
import { GraphNodeDetails } from '@/components/graph/GraphNodeDetails'

export const KnowledgeGraphPage: React.FC = () => {
  const { currentWorkspace } = useWorkspace()
  const [graphData, setGraphData] = useState<GraphData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [selectedTypes, setSelectedTypes] = useState<GraphNodeType[]>(['note', 'document', 'concept'])
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })

  useEffect(() => {
    if (!currentWorkspace) return
    let cancelled = false

    const fetchGraph = async () => {
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams()
        if (selectedTypes.length > 0 && selectedTypes.length < 3) {
          params.set('types', selectedTypes.join(','))
        }
        if (selectedTag) {
          params.set('tags', selectedTag)
        }
        if (search.trim()) {
          params.set('search', search.trim())
        }
        const queryStr = params.toString()
        const endpoint = `/workspaces/${currentWorkspace.id}/graph${queryStr ? `?${queryStr}` : ''}`
        const res = await api.get<GraphData>(endpoint)
        if (!cancelled) {
          if (res.success && res.data) {
            setGraphData(res.data)
          } else {
            setError(res.error?.message || 'Failed to load knowledge graph.')
          }
        }
      } catch {
        if (!cancelled) {
          setError('Network error while loading knowledge graph.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchGraph()
    return () => {
      cancelled = true
    }
  }, [currentWorkspace, selectedTypes, selectedTag, search])

  const handleToggleType = (type: GraphNodeType) => {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    )
  }

  const handleResetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Network className="w-6 h-6 text-violet-400" />
            Knowledge Graph
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Explore connections across your workspace notes, documents, and concepts.
          </p>
        </div>

        {graphData && (
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <span className="px-2.5 py-1 rounded-lg bg-[#0D111D] border border-[#1F293D]">
              {graphData.stats.total_nodes} Nodes
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#0D111D] border border-[#1F293D]">
              {graphData.stats.total_edges} Connections
            </span>
          </div>
        )}
      </div>

      <GraphControls
        search={search}
        onSearchChange={setSearch}
        selectedTypes={selectedTypes}
        onToggleType={handleToggleType}
        availableTags={graphData?.available_tags || []}
        selectedTag={selectedTag}
        onSelectTag={setSelectedTag}
        onZoomIn={() => setZoom((z) => Math.min(2.5, Number((z + 0.2).toFixed(2))))}
        onZoomOut={() => setZoom((z) => Math.max(0.4, Number((z - 0.2).toFixed(2))))}
        onResetView={handleResetView}
      />

      {loading ? (
        <div className="h-[560px] rounded-xl bg-[#0D111D] border border-[#1F293D] flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
          <p className="text-sm">Building workspace knowledge graph...</p>
        </div>
      ) : error ? (
        <div className="h-[560px] rounded-xl bg-[#0D111D] border border-rose-500/30 flex flex-col items-center justify-center gap-2 text-rose-300 p-6 text-center">
          <AlertCircle className="w-7 h-7" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      ) : !graphData || graphData.nodes.length === 0 ? (
        <div className="h-[560px] rounded-xl bg-[#0D111D] border border-[#1F293D] flex flex-col items-center justify-center gap-2 text-slate-400 p-6 text-center">
          <Network className="w-8 h-8 text-slate-500" />
          <p className="text-sm font-semibold text-slate-200">No graph nodes found</p>
          <p className="text-xs text-slate-500 max-w-md">
            Create notes, add tags, or upload documents in this workspace to visualize their connections.
          </p>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-4">
          <GraphCanvas
            nodes={graphData.nodes}
            edges={graphData.edges}
            selectedNodeId={selectedNode?.id || null}
            onSelectNode={setSelectedNode}
            zoom={zoom}
            onZoomChange={setZoom}
            pan={pan}
            onPanChange={setPan}
          />
          <GraphNodeDetails
            node={selectedNode}
            allNodes={graphData.nodes}
            edges={graphData.edges}
            onSelectNode={setSelectedNode}
            onClose={() => setSelectedNode(null)}
          />
        </div>
      )}
    </div>
  )
}
