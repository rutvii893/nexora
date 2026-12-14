"""
Knowledge Graph API Endpoints
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Path, Query

from app.core.permissions import require_workspace_member, WorkspaceRole
from app.models.common import ApiResponse
from app.services.graph_service import (
    GraphService,
    GraphResponse,
    GraphNodeDetailResponse,
)

router = APIRouter(prefix="/workspaces/{workspace_id}/graph", tags=["Knowledge Graph"])


@router.get("", response_model=ApiResponse[GraphResponse])
async def get_workspace_graph(
    workspace_id: str = Path(...),
    types: Optional[str] = Query(None, description="Comma-separated node types: note,document,concept"),
    tags: Optional[str] = Query(None, description="Comma-separated tag names"),
    search: Optional[str] = Query(None, description="Filter nodes by label or subtitle"),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    content_types: Optional[List[str]] = types.split(",") if types else None
    tag_list: Optional[List[str]] = tags.split(",") if tags else None
    graph = GraphService.get_workspace_graph(
        workspace_id=workspace_id,
        content_types=content_types,
        tags=tag_list,
        search=search,
    )
    return ApiResponse(data=graph)


@router.get("/related/{node_id}", response_model=ApiResponse[GraphNodeDetailResponse])
async def get_related_graph_nodes(
    workspace_id: str = Path(...),
    node_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    details = GraphService.get_related_nodes(workspace_id=workspace_id, node_id=node_id)
    return ApiResponse(data=details)


@router.get("/{node_id}", response_model=ApiResponse[GraphNodeDetailResponse])
async def get_graph_node_details(
    workspace_id: str = Path(...),
    node_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    details = GraphService.get_node_details(workspace_id=workspace_id, node_id=node_id)
    return ApiResponse(data=details)
