import React, { useEffect, useRef, useState } from 'react'
import { GraphEdge, GraphNode } from '@/types/graph'

interface GraphCanvasProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  selectedNodeId: string | null
  onSelectNode: (node: GraphNode) => void
  zoom: number
  onZoomChange: (zoom: number) => void
  pan: { x: number; y: number }
  onPanChange: (pan: { x: number; y: number }) => void
}

interface NodePos {
  x: number
  y: number
}

const NODE_COLORS: Record<string, { fill: string; stroke: string; glow: string }> = {
  note: { fill: '#4f46e5', stroke: '#818cf8', glow: 'rgba(99, 102, 241, 0.35)' },
  document: { fill: '#0891b2', stroke: '#22d3ee', glow: 'rgba(34, 211, 238, 0.35)' },
  concept: { fill: '#7c3aed', stroke: '#c4b5fd', glow: 'rgba(139, 92, 246, 0.35)' },
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  zoom,
  onZoomChange,
  pan,
  onPanChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [positions, setPositions] = useState<Record<string, NodePos>>({})
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null)
  const [isPanning, setIsPanning] = useState(false)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  // Compute deterministic initial layout when nodes change
  useEffect(() => {
    const cx = 420
    const cy = 280
    setPositions((prev) => {
      const next: Record<string, NodePos> = {}
      const total = Math.max(nodes.length, 1)
      nodes.forEach((node, idx) => {
        if (prev[node.id]) {
          next[node.id] = prev[node.id]
        } else {
          const angle = (2 * Math.PI * idx) / total
          const radius = node.type === 'concept' ? 115 : node.type === 'note' ? 205 : 245
          next[node.id] = {
            x: cx + Math.cos(angle) * radius,
            y: cy + Math.sin(angle) * radius,
          }
        }
      })
      return next
    })
  }, [nodes])

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.1 : -0.1
    onZoomChange(Math.min(2.5, Math.max(0.4, Number((zoom + delta).toFixed(2)))))
  }

  const handleMouseDownCanvas = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.target === svgRef.current) {
      setIsPanning(true)
      dragStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y }
    }
  }

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (draggingNodeId) {
      const svg = svgRef.current
      if (!svg) return
      const rect = svg.getBoundingClientRect()
      const x = (e.clientX - rect.left - pan.x) / zoom
      const y = (e.clientY - rect.top - pan.y) / zoom
      setPositions((prev) => ({
        ...prev,
        [draggingNodeId]: { x, y },
      }))
    } else if (isPanning) {
      onPanChange({
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      })
    }
  }

  const handleMouseUp = () => {
    setDraggingNodeId(null)
    setIsPanning(false)
  }

  const activeFocusId = hoveredNodeId || selectedNodeId
  const connectedToFocus = new Set<string>()
  if (activeFocusId) {
    connectedToFocus.add(activeFocusId)
    edges.forEach((e) => {
      if (e.source === activeFocusId) connectedToFocus.add(e.target)
      if (e.target === activeFocusId) connectedToFocus.add(e.source)
    })
  }

  return (
    <div className="relative flex-1 h-[560px] rounded-xl bg-[#070913] border border-[#1F293D] overflow-hidden">
      <svg
        ref={svgRef}
        className={`w-full h-full ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDownCanvas}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Edges */}
          {edges.map((edge) => {
            const src = positions[edge.source]
            const tgt = positions[edge.target]
            if (!src || !tgt) return null
            const isHighlighted =
              !activeFocusId ||
              edge.source === activeFocusId ||
              edge.target === activeFocusId

            return (
              <line
                key={edge.id}
                x1={src.x}
                y1={src.y}
                x2={tgt.x}
                y2={tgt.y}
                stroke={isHighlighted ? '#8b5cf6' : '#1f293d'}
                strokeOpacity={isHighlighted ? 0.65 : 0.25}
                strokeWidth={edge.type === 'shared_tag' ? 2 : 1.5}
                strokeDasharray={edge.type === 'related_content' ? '4 4' : undefined}
              />
            )
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const pos = positions[node.id]
            if (!pos) return null
            const colors = NODE_COLORS[node.type] || NODE_COLORS.note
            const isSelected = selectedNodeId === node.id
            const isDimmed = activeFocusId ? !connectedToFocus.has(node.id) : false
            const radius = node.type === 'concept' ? 16 : 20

            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                className="cursor-pointer transition-opacity duration-150"
                style={{ opacity: isDimmed ? 0.3 : 1 }}
                onMouseDown={(e) => {
                  e.stopPropagation()
                  setDraggingNodeId(node.id)
                }}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectNode(node)
                }}
              >
                {isSelected && (
                  <circle
                    r={radius + 7}
                    fill="none"
                    stroke={colors.stroke}
                    strokeWidth={2}
                    strokeOpacity={0.7}
                  />
                )}
                <circle
                  r={radius}
                  fill={colors.fill}
                  stroke={colors.stroke}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                />
                <text
                  y={radius + 14}
                  textAnchor="middle"
                  className="fill-slate-200 text-[11px] font-medium pointer-events-none select-none"
                >
                  {node.label.length > 22 ? `${node.label.slice(0, 20)}...` : node.label}
                </text>
              </g>
            )
          })}
        </g>
      </svg>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#0D111D]/90 border border-[#1F293D] text-[11px] text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" /> Note
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" /> Document
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-violet-500 inline-block" /> Concept
        </span>
      </div>
    </div>
  )
}
