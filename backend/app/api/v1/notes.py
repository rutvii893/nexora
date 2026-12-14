"""
Notes and Tags API Endpoints
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Path, Query
from app.core.auth import get_current_user, AuthenticatedUser
from app.core.permissions import require_workspace_member, WorkspaceRole
from app.models.common import ApiResponse
from app.models.note import NoteCreate, NoteUpdate, NoteOut
from app.services.note_service import NoteService

router = APIRouter(prefix="/workspaces/{workspace_id}/notes", tags=["Notes"])

@router.get("", response_model=ApiResponse[List[NoteOut]])
async def list_notes(
    workspace_id: str = Path(...),
    tag_id: Optional[str] = Query(None),
    is_pinned: Optional[bool] = Query(None),
    search: Optional[str] = Query(None),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    notes = NoteService.list_notes(workspace_id, tag_id=tag_id, is_pinned=is_pinned, search_query=search)
    return ApiResponse(data=notes)

@router.post("", response_model=ApiResponse[NoteOut])
async def create_note(
    workspace_id: str = Path(...),
    payload: NoteCreate = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
    current_user: AuthenticatedUser = Depends(get_current_user)
):
    note = NoteService.create_note(workspace_id, current_user.id, payload)
    return ApiResponse(data=note)

@router.get("/{note_id}", response_model=ApiResponse[NoteOut])
async def get_note(
    workspace_id: str = Path(...),
    note_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    note = NoteService.get_note(workspace_id, note_id)
    return ApiResponse(data=note)

@router.put("/{note_id}", response_model=ApiResponse[NoteOut])
async def update_note(
    workspace_id: str = Path(...),
    note_id: str = Path(...),
    payload: NoteUpdate = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    updated = NoteService.update_note(workspace_id, note_id, payload)
    return ApiResponse(data=updated)

@router.delete("/{note_id}", response_model=ApiResponse[bool])
async def delete_note(
    workspace_id: str = Path(...),
    note_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    success = NoteService.delete_note(workspace_id, note_id)
    return ApiResponse(data=success, message="Note deleted successfully")
