"""
Unified Search API Endpoints (Keyword & Semantic)
"""
from typing import Optional
from fastapi import APIRouter, Depends, Path, Query
from app.core.permissions import require_workspace_member, WorkspaceRole
from app.models.common import ApiResponse
from app.models.search import SearchResponse, SearchResultItem
from app.db.supabase_client import get_supabase_admin_client
from app.services.rag_service import RAGService

router = APIRouter(prefix="/workspaces/{workspace_id}/search", tags=["Search"])

@router.get("", response_model=ApiResponse[SearchResponse])
async def search_workspace(
    workspace_id: str = Path(...),
    q: str = Query(..., min_length=1),
    mode: str = Query("hybrid", pattern=r"^(hybrid|keyword|semantic)$"),
    limit: int = Query(10, ge=1, le=50),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    client = get_supabase_admin_client()
    results = []

    # 1. Keyword Full-Text Search
    if mode in ["hybrid", "keyword"] and client is not None:
        try:
            fts_res = client.rpc("hybrid_workspace_search", {
                "p_workspace_id": workspace_id,
                "query_text": q,
                "result_limit": limit
            }).execute()

            for item in (fts_res.data or []):
                results.append(SearchResultItem(
                    id=item["entity_id"],
                    entity_type=item["entity_type"],
                    title=item["title"],
                    snippet=item["snippet"],
                    score=float(item.get("score", 1.0)),
                    created_at=item.get("created_at")
                ))
        except Exception as e:
            print(f"[-] Keyword search error: {e}")

    # 2. Semantic Vector Search
    if mode in ["hybrid", "semantic"]:
        chunks = RAGService.retrieve_relevant_chunks(
            workspace_id=workspace_id,
            query=q,
            top_k=limit
        )
        for chunk in chunks:
            results.append(SearchResultItem(
                id=str(chunk.get("id")),
                entity_type="chunk",
                title=chunk.get("document_title", "Document Chunk"),
                snippet=chunk.get("content", "")[:200] + "...",
                score=float(chunk.get("similarity", 0.8))
            ))

    # Sort results by score descending
    results = sorted(results, key=lambda x: x.score, reverse=True)[:limit]

    return ApiResponse(
        data=SearchResponse(
            query=q,
            mode=mode,
            total_results=len(results),
            results=results
        )
    )
