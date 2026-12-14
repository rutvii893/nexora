export type GraphNodeType = 'note' | 'document' | 'concept'

export interface GraphNode {
  id: string
  entity_id: string
  type: GraphNodeType
  label: string
  subtitle?: string | null
  tags: string[]
  metadata: Record<string, unknown>
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  type: 'tagged_with' | 'shared_tag' | 'related_content' | string
  weight: number
  label?: string | null
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
  available_tags: string[]
  stats: {
    total_nodes: number
    total_edges: number
    notes: number
    documents: number
    concepts: number
  }
}
