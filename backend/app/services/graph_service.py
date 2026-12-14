"""
Knowledge Graph Service
Builds workspace-scoped knowledge graphs connecting notes, documents, and concepts (tags/keywords)
without requiring per-request LLM calls or N+1 database queries.
"""
import re
from typing import Any, Dict, List, Optional, Set, Tuple
from pydantic import BaseModel

from app.core.exceptions import NotFoundException
from app.db.supabase_client import get_supabase_admin_client


STOPWORDS: Set[str] = {
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "you", "your", "all", "can", "will",
    "into", "about", "more", "when", "what", "which", "their", "there", "been",
    "being", "also", "than", "then", "them", "these", "those", "such", "only",
    "over", "some", "could", "would", "should", "using", "used", "use", "file",
    "note", "document", "txt", "pdf", "docx", "md",
}


class GraphNode(BaseModel):
    id: str
    entity_id: str
    type: str  # "note" | "document" | "concept"
    label: str
    subtitle: Optional[str] = None
    tags: List[str] = []
    metadata: Dict[str, Any] = {}


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    type: str  # "tagged_with" | "shared_tag" | "related_content"
    weight: float = 1.0
    label: Optional[str] = None


class GraphResponse(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]
    available_tags: List[str] = []
    stats: Dict[str, int] = {}


class GraphNodeDetailResponse(BaseModel):
    node: GraphNode
    related_nodes: List[GraphNode]
    edges: List[GraphEdge]


def _extract_keywords(text: str) -> Set[str]:
    if not text:
        return set()
    tokens = re.findall(r"[a-zA-Z0-9]{3,}", text.lower())
    return {t for t in tokens if t not in STOPWORDS}


class GraphService:
    @staticmethod
    def _fetch_workspace_entities(workspace_id: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        client = get_supabase_admin_client()
        if client is None:
            return [], []

        notes_res = (
            client.table("notes")
            .select("id, title, content, is_pinned, updated_at, note_tags(tags(id, name, color))")
            .eq("workspace_id", workspace_id)
            .execute()
        )
        docs_res = (
            client.table("documents")
            .select("id, title, file_name, file_type, status, chunk_count, created_at")
            .eq("workspace_id", workspace_id)
            .execute()
        )
        return (notes_res.data or []), (docs_res.data or [])

    @staticmethod
    def _build_full_graph(workspace_id: str) -> Tuple[List[GraphNode], List[GraphEdge], List[str]]:
        notes, docs = GraphService._fetch_workspace_entities(workspace_id)
        if not notes and not docs:
            return [], [], []

        nodes: List[GraphNode] = []
        edges: List[GraphEdge] = []
        seen_edge_keys: Set[Tuple[str, str, str]] = set()
        concept_nodes: Dict[str, GraphNode] = {}
        node_keywords: Dict[str, Set[str]] = {}
        tag_to_note_ids: Dict[str, List[str]] = {}
        available_tags_set: Set[str] = set()

        def add_edge(source: str, target: str, edge_type: str, weight: float = 1.0, label: Optional[str] = None):
            a, b = (source, target) if source <= target else (target, source)
            key = (a, b, edge_type)
            if key in seen_edge_keys or source == target:
                return
            seen_edge_keys.add(key)
            edges.append(
                GraphEdge(
                    id=f"edge:{a}:{b}:{edge_type}",
                    source=source,
                    target=target,
                    type=edge_type,
                    weight=round(weight, 3),
                    label=label,
                )
            )

        # 1. Note nodes + Concept (tag) nodes
        for n in notes:
            note_id = str(n["id"])
            node_id = f"note:{note_id}"
            title = n.get("title") or "Untitled Note"
            content = n.get("content") or ""
            raw_note_tags = n.get("note_tags") or []

            tag_names: List[str] = []
            for nt in raw_note_tags:
                tag_obj = nt.get("tags") if isinstance(nt, dict) else None
                if tag_obj and tag_obj.get("name"):
                    t_name = str(tag_obj["name"])
                    t_id = str(tag_obj.get("id") or t_name.lower())
                    tag_names.append(t_name)
                    available_tags_set.add(t_name)

                    concept_id = f"concept:{t_id}"
                    if concept_id not in concept_nodes:
                        concept_nodes[concept_id] = GraphNode(
                            id=concept_id,
                            entity_id=t_id,
                            type="concept",
                            label=t_name,
                            subtitle="Tag / Concept",
                            tags=[t_name],
                            metadata={"color": tag_obj.get("color") or "#8b5cf6"},
                        )
                    add_edge(node_id, concept_id, "tagged_with", weight=1.0, label="tagged")
                    tag_to_note_ids.setdefault(t_name, []).append(node_id)

            snippet = content[:140].strip() + ("..." if len(content) > 140 else "")
            nodes.append(
                GraphNode(
                    id=node_id,
                    entity_id=note_id,
                    type="note",
                    label=title,
                    subtitle=snippet or "Empty note",
                    tags=tag_names,
                    metadata={
                        "is_pinned": bool(n.get("is_pinned", False)),
                        "updated_at": n.get("updated_at"),
                    },
                )
            )
            node_keywords[node_id] = _extract_keywords(f"{title} {content}")

        # 2. Document nodes
        for d in docs:
            doc_id = str(d["id"])
            node_id = f"doc:{doc_id}"
            title = d.get("title") or d.get("file_name") or "Untitled Document"
            file_type = d.get("file_type") or "document"
            nodes.append(
                GraphNode(
                    id=node_id,
                    entity_id=doc_id,
                    type="document",
                    label=title,
                    subtitle=f"{d.get('status', 'indexed')} • {d.get('chunk_count', 0)} chunks",
                    tags=[],
                    metadata={
                        "file_name": d.get("file_name"),
                        "file_type": file_type,
                        "status": d.get("status"),
                        "chunk_count": d.get("chunk_count", 0),
                        "created_at": d.get("created_at"),
                    },
                )
            )
            node_keywords[node_id] = _extract_keywords(f"{title} {d.get('file_name', '')}")

        # Add concept nodes
        nodes.extend(concept_nodes.values())

        # 3. Shared tag edges between notes
        for t_name, note_ids in tag_to_note_ids.items():
            for i in range(len(note_ids)):
                for j in range(i + 1, len(note_ids)):
                    add_edge(note_ids[i], note_ids[j], "shared_tag", weight=0.9, label=t_name)

        # 4. Content/keyword similarity edges between notes & documents
        content_node_ids = [n.id for n in nodes if n.type in ("note", "document")]
        for i in range(len(content_node_ids)):
            id_a = content_node_ids[i]
            kw_a = node_keywords.get(id_a, set())
            if not kw_a:
                continue
            for j in range(i + 1, len(content_node_ids)):
                id_b = content_node_ids[j]
                kw_b = node_keywords.get(id_b, set())
                if not kw_b:
                    continue
                overlap = kw_a & kw_b
                if len(overlap) >= 2:
                    union_len = len(kw_a | kw_b)
                    jaccard = len(overlap) / union_len if union_len else 0.0
                    if jaccard >= 0.08:
                        top_terms = ", ".join(sorted(overlap)[:2])
                        add_edge(id_a, id_b, "related_content", weight=min(1.0, jaccard * 3), label=top_terms)

        return nodes, edges, sorted(available_tags_set)

    @staticmethod
    def get_workspace_graph(
        workspace_id: str,
        content_types: Optional[List[str]] = None,
        tags: Optional[List[str]] = None,
        search: Optional[str] = None,
    ) -> GraphResponse:
        nodes, edges, available_tags = GraphService._build_full_graph(workspace_id)

        filtered_nodes = nodes
        if content_types:
            allowed_types = {t.strip().lower() for t in content_types if t.strip()}
            filtered_nodes = [n for n in filtered_nodes if n.type in allowed_types]

        if tags:
            allowed_tags = {t.strip().lower() for t in tags if t.strip()}
            filtered_nodes = [
                n for n in filtered_nodes
                if any(tag.lower() in allowed_tags for tag in n.tags)
            ]

        if search and search.strip():
            q = search.strip().lower()
            filtered_nodes = [
                n for n in filtered_nodes
                if q in n.label.lower() or (n.subtitle and q in n.subtitle.lower())
            ]

        kept_ids = {n.id for n in filtered_nodes}
        filtered_edges = [e for e in edges if e.source in kept_ids and e.target in kept_ids]

        stats = {
            "total_nodes": len(filtered_nodes),
            "total_edges": len(filtered_edges),
            "notes": sum(1 for n in filtered_nodes if n.type == "note"),
            "documents": sum(1 for n in filtered_nodes if n.type == "document"),
            "concepts": sum(1 for n in filtered_nodes if n.type == "concept"),
        }
        return GraphResponse(
            nodes=filtered_nodes,
            edges=filtered_edges,
            available_tags=available_tags,
            stats=stats,
        )

    @staticmethod
    def get_node_details(workspace_id: str, node_id: str) -> GraphNodeDetailResponse:
        nodes, edges, _ = GraphService._build_full_graph(workspace_id)
        node_map = {n.id: n for n in nodes}
        target_node = node_map.get(node_id)
        if not target_node:
            raise NotFoundException("Graph node not found in this workspace")

        connected_edges = [e for e in edges if e.source == node_id or e.target == node_id]
        neighbor_ids = {
            e.target if e.source == node_id else e.source
            for e in connected_edges
        }
        related_nodes = [node_map[nid] for nid in neighbor_ids if nid in node_map]

        return GraphNodeDetailResponse(
            node=target_node,
            related_nodes=related_nodes,
            edges=connected_edges,
        )

    @staticmethod
    def get_related_nodes(workspace_id: str, node_id: str) -> GraphNodeDetailResponse:
        return GraphService.get_node_details(workspace_id, node_id)
