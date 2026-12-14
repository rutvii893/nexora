"""
Workspace and Member Management Endpoints
"""
from typing import List
from fastapi import APIRouter, Depends, Path, status
from app.core.auth import get_current_user, AuthenticatedUser
from app.core.permissions import require_workspace_member, WorkspaceRole
from app.models.common import ApiResponse
from app.models.workspace import (
    WorkspaceCreate, WorkspaceUpdate, WorkspaceOut, WorkspaceMemberOut, MemberAdd, MemberRoleUpdate
)
from app.services.workspace_service import WorkspaceService

router = APIRouter(prefix="/workspaces", tags=["Workspaces"])

@router.get("", response_model=ApiResponse[List[WorkspaceOut]])
async def list_workspaces(current_user: AuthenticatedUser = Depends(get_current_user)):
    workspaces = WorkspaceService.list_user_workspaces(current_user.id)
    return ApiResponse(data=workspaces)

@router.post("", response_model=ApiResponse[WorkspaceOut], status_code=status.HTTP_201_CREATED)
async def create_workspace(
    payload: WorkspaceCreate,
    current_user: AuthenticatedUser = Depends(get_current_user)
):
    workspace = WorkspaceService.create_workspace(current_user.id, payload)
    return ApiResponse(data=workspace)

@router.get("/{workspace_id}", response_model=ApiResponse[WorkspaceOut])
async def get_workspace(
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
    current_user: AuthenticatedUser = Depends(get_current_user)
):
    workspace = WorkspaceService.get_workspace_by_id(workspace_id, current_user.id)
    return ApiResponse(data=workspace)

@router.put("/{workspace_id}", response_model=ApiResponse[WorkspaceOut])
async def update_workspace(
    payload: WorkspaceUpdate,
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.ADMIN))
):
    workspace = WorkspaceService.update_workspace(
        workspace_id=workspace_id,
        payload=payload,
        caller_role=membership["role"]
    )
    return ApiResponse(data=workspace)

@router.delete("/{workspace_id}", response_model=ApiResponse[dict])
async def delete_workspace(
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.OWNER))
):
    WorkspaceService.delete_workspace(
        workspace_id=workspace_id,
        caller_role=membership["role"]
    )
    return ApiResponse(data={"deleted": True, "workspace_id": workspace_id})

@router.get("/{workspace_id}/members", response_model=ApiResponse[List[WorkspaceMemberOut]])
async def list_members(
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    members = WorkspaceService.list_members(workspace_id)
    return ApiResponse(data=members)

@router.post("/{workspace_id}/members", response_model=ApiResponse[WorkspaceMemberOut], status_code=status.HTTP_201_CREATED)
async def add_member(
    payload: MemberAdd,
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.ADMIN))
):
    member = WorkspaceService.add_member(
        workspace_id=workspace_id,
        email=payload.email,
        role=payload.role,
        caller_role=membership["role"]
    )
    return ApiResponse(data=member)

@router.put("/{workspace_id}/members/{member_id}", response_model=ApiResponse[WorkspaceMemberOut])
async def update_member_role(
    payload: MemberRoleUpdate,
    workspace_id: str = Path(...),
    member_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.ADMIN))
):
    member = WorkspaceService.update_member_role(
        workspace_id=workspace_id,
        member_id=member_id,
        new_role=payload.role,
        caller_id=membership["user_id"],
        caller_role=membership["role"]
    )
    return ApiResponse(data=member)

@router.delete("/{workspace_id}/members/{member_id}", response_model=ApiResponse[dict])
async def remove_member(
    workspace_id: str = Path(...),
    member_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    WorkspaceService.remove_member(
        workspace_id=workspace_id,
        target_member_id=member_id,
        caller_id=membership["user_id"],
        caller_role=membership["role"]
    )
    return ApiResponse(data={"removed": True, "member_id": member_id})
