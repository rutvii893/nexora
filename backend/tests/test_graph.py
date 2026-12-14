"""
Knowledge Graph Unit & API Tests
"""
from unittest.mock import patch
import pytest

from app.core.exceptions import NotFoundException
from app.services.graph_service import GraphService


SAMPLE_NOTES = [
    {
        "id": "n1",
        "title": "Vector Databases Overview",
        "content": "pgvector enables semantic retrieval and hybrid search inside PostgreSQL.",
        "is_pinned": True,
        "updated_at": "2026-01-01T00:00:00Z",
        "note_tags": [
            {"tags": {"id": "t1", "name": "AI", "color": "#8b5cf6"}},
            {"tags": {"id": "t2", "name": "Search", "color": "#6366f1"}},
        ],
    },
    {
        "id": "n2",
        "title": "RAG Pipeline Architecture",
        "content": "Retrieval augmented generation combines semantic retrieval with LLM prompts.",
        "is_pinned": False,
        "updated_at": "2026-01-02T00:00:00Z",
        "note_tags": [
            {"tags": {"id": "t1", "name": "AI", "color": "#8b5cf6"}},
        ],
    },
]

SAMPLE_DOCS = [
    {
        "id": "d1",
        "title": "Semantic Retrieval Whitepaper",
        "file_name": "semantic_retrieval.pdf",
        "file_type": "application/pdf",
        "status": "indexed",
        "chunk_count": 12,
        "created_at": "2026-01-03T00:00:00Z",
    }
]


def test_graph_unauthenticated(client):
    res = client.get("/api/v1/workspaces/ws-1/graph")
    assert res.status_code == 401


def test_empty_workspace_graph():
    with patch.object(GraphService, "_fetch_workspace_entities", return_value=([], [])):
        graph = GraphService.get_workspace_graph("ws-empty")
    assert graph.nodes == []
    assert graph.edges == []
    assert graph.stats["total_nodes"] == 0
    assert graph.stats["total_edges"] == 0


def test_graph_generation_and_relationships():
    with patch.object(GraphService, "_fetch_workspace_entities", return_value=(SAMPLE_NOTES, SAMPLE_DOCS)):
        graph = GraphService.get_workspace_graph("ws-1")

    node_ids = {n.id for n in graph.nodes}
    assert "note:n1" in node_ids
    assert "note:n2" in node_ids
    assert "doc:d1" in node_ids
    assert "concept:t1" in node_ids
    assert "concept:t2" in node_ids

    edge_types = {e.type for e in graph.edges}
    assert "tagged_with" in edge_types
    assert "shared_tag" in edge_types
    assert "related_content" in edge_types

    # Ensure no duplicate edge IDs
    edge_ids = [e.id for e in graph.edges]
    assert len(edge_ids) == len(set(edge_ids))


def test_graph_filtering_by_type_and_tag():
    with patch.object(GraphService, "_fetch_workspace_entities", return_value=(SAMPLE_NOTES, SAMPLE_DOCS)):
        docs_only = GraphService.get_workspace_graph("ws-1", content_types=["document"])
        assert len(docs_only.nodes) == 1
        assert docs_only.nodes[0].id == "doc:d1"
        assert docs_only.edges == []

        search_filtered = GraphService.get_workspace_graph("ws-1", tags=["Search"])
        assert [n.id for n in search_filtered.nodes] == ["note:n1", "concept:t2"]


def test_graph_node_details_and_workspace_isolation():
    def fake_fetch(ws_id: str):
        if ws_id == "ws-1":
            return (SAMPLE_NOTES, SAMPLE_DOCS)
        return ([], [])

    with patch.object(GraphService, "_fetch_workspace_entities", side_effect=fake_fetch):
        details = GraphService.get_node_details("ws-1", "note:n1")
        assert details.node.id == "note:n1"
        assert len(details.related_nodes) >= 1

        with pytest.raises(NotFoundException):
            GraphService.get_node_details("ws-2", "note:n1")
