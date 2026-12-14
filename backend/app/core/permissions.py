"""
Role-Based Access Control (RBAC) & Workspace Tenancy Authorization
"""
from enum import Enum
from typing import Optional, Callable
from fastapi import Depends, Path
from app.core.auth import get_current_user, AuthenticatedUser
from app.core.exceptions import ForbiddenException, NotFoundException
from app.db.supabase_client import get_supabase_admin_client

class WorkspaceRole(str, Enum):
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"

ROLE_HIERARCHY = {
    WorkspaceRole.OWNER: 3,
    WorkspaceRole.ADMIN: 2,
    WorkspaceRole.MEMBER: 1,
}

def require_workspace_member(min_role: WorkspaceRole = WorkspaceRole.MEMBER) -> Callable:
    """
    FastAPI dependency that validates whether the authenticated user has access
    to the workspace specified in the URL path and possesses at least `min_role`.
    """
    async def dependency(
        workspace_id: str = Path(..., description="The UUID of the workspace"),
        current_user: AuthenticatedUser = Depends(get_current_user)
    ) -> dict:
        admin_client = get_supabase_admin_client()

        # If running offline or in demo mode without live DB connection:
        if admin_client is None:
            return {
                "workspace_id": workspace_id,
                "user_id": current_user.id,
                "role": WorkspaceRole.OWNER.value,
                "is_mock": True
            }

        # Query membership from Supabase
        try:
            response = admin_client.table("workspace_members") \
                .select("role") \
                .eq("workspace_id", workspace_id) \
                .eq("user_id", current_user.id) \
                .execute()

            if not response.data or len(response.data) == 0:
                # Check if user is the direct owner of the workspace
                ws_response = admin_client.table("workspaces") \
                    .select("owner_id") \
                    .eq("id", workspace_id) \
                    .execute()
                if not ws_response.data:
                    raise NotFoundException("Workspace not found")
                if ws_response.data[0]["owner_id"] == current_user.id:
                    user_role_str = WorkspaceRole.OWNER.value
                else:
                    raise ForbiddenException("You do not have access to this workspace")
            else:
                user_role_str = response.data[0]["role"]
        except (NotFoundException, ForbiddenException):
            raise
        except Exception as e:
            print(f"[!] require_workspace_member error: {e}")
            raise ForbiddenException("You do not have access to this workspace or workspace does not exist")

        user_role = WorkspaceRole(user_role_str)
        if ROLE_HIERARCHY.get(user_role, 0) < ROLE_HIERARCHY.get(min_role, 0):
            raise ForbiddenException(
                f"Action requires '{min_role.value}' role, but your role is '{user_role.value}'"
            )

        return {
            "workspace_id": workspace_id,
            "user_id": current_user.id,
            "role": user_role.value,
        }

    return dependency
