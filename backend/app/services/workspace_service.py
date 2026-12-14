"""
Workspace Business Logic Service
"""
import re
import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any

from app.db.supabase_client import get_supabase_admin_client
from app.models.workspace import (
    WorkspaceCreate, WorkspaceUpdate, WorkspaceOut, WorkspaceMemberOut
)
from app.core.exceptions import (
    NotFoundException, ConflictException, ForbiddenException, BadRequestException
)

# In-memory mock storage for local offline development when Supabase DB is unpopulated
_mock_workspaces: Dict[str, Dict[str, Any]] = {}
_mock_members: List[Dict[str, Any]] = []

class WorkspaceService:
    @staticmethod
    def _slugify(name: str) -> str:
        slug = re.sub(r"[^\w\s-]", "", name.lower()).strip()
        slug = re.sub(r"[-\s]+", "-", slug)
        return slug or "workspace"

    @staticmethod
    def list_user_workspaces(user_id: str) -> List[WorkspaceOut]:
        client = get_supabase_admin_client()
        if client is None:
            if not _mock_workspaces:
                default_id = "11111111-1111-1111-1111-111111111111"
                now = datetime.utcnow().isoformat() + "Z"
                _mock_workspaces[default_id] = {
                    "id": default_id,
                    "name": "Personal Brain",
                    "slug": "personal-brain",
                    "description": "Your private AI second brain workspace",
                    "owner_id": user_id,
                    "is_personal": True,
                    "created_at": now,
                    "updated_at": now,
                }
                _mock_members.append({
                    "id": "m-default-owner",
                    "workspace_id": default_id,
                    "user_id": user_id,
                    "role": "owner",
                    "joined_at": now,
                    "email": "demo@nexora.ai",
                    "full_name": "Nexora Owner"
                })

            res = []
            for m in _mock_members:
                if m["user_id"] == user_id:
                    ws_data = _mock_workspaces.get(m["workspace_id"])
                    if ws_data:
                        ws_copy = dict(ws_data)
                        ws_copy["member_role"] = m["role"]
                        ws_copy["member_count"] = sum(1 for x in _mock_members if x["workspace_id"] == m["workspace_id"])
                        ws_copy["document_count"] = 0
                        ws_copy["note_count"] = 0
                        res.append(WorkspaceOut(**ws_copy))
            return res

        # Live Supabase query
        try:
            memberships = client.table("workspace_members") \
                .select("workspace_id, role") \
                .eq("user_id", user_id) \
                .execute()

            if not memberships.data:
                return []

            role_map = {m["workspace_id"]: m["role"] for m in memberships.data if "workspace_id" in m}
            ws_ids = list(role_map.keys())
            if not ws_ids:
                return []

            ws_res = client.table("workspaces").select("*").in_("id", ws_ids).execute()
            results = []
            for ws_data in (ws_res.data or []):
                ws_id = ws_data["id"]
                ws_data["member_role"] = role_map.get(ws_id, "member")
                m_cnt = client.table("workspace_members") \
                    .select("id", count="exact") \
                    .eq("workspace_id", ws_id) \
                    .execute()
                ws_data["member_count"] = m_cnt.count or 1
                results.append(WorkspaceOut(**ws_data))

            return results
        except Exception as e:
            print(f"[!] list_user_workspaces error: {e}")
            return []

    @staticmethod
    def create_workspace(user_id: str, payload: WorkspaceCreate) -> WorkspaceOut:
        client = get_supabase_admin_client()
        slug = payload.slug or WorkspaceService._slugify(payload.name)
        now = datetime.utcnow().isoformat() + "Z"

        if client is None:
            ws_id = str(uuid.uuid4())
            new_ws = {
                "id": ws_id,
                "name": payload.name,
                "slug": slug,
                "description": payload.description,
                "owner_id": user_id,
                "is_personal": payload.is_personal,
                "created_at": now,
                "updated_at": now,
            }
            _mock_workspaces[ws_id] = new_ws
            _mock_members.append({
                "id": f"m-{uuid.uuid4()}",
                "workspace_id": ws_id,
                "user_id": user_id,
                "role": "owner",
                "joined_at": now,
                "email": "owner@nexora.ai",
                "full_name": "Workspace Owner"
            })
            out = dict(new_ws)
            out["member_role"] = "owner"
            out["member_count"] = 1
            out["document_count"] = 0
            out["note_count"] = 0
            return WorkspaceOut(**out)

        # Insert workspace in Supabase
        try:
            print(f"[Workspace Service] Creating workspace '{payload.name}' for user {user_id}")
            ws_res = client.table("workspaces").insert({
                "name": payload.name,
                "slug": slug,
                "description": payload.description,
                "owner_id": user_id,
                "is_personal": payload.is_personal
            }).execute()

            if not ws_res.data:
                raise ConflictException("Failed to create workspace or workspace name already exists")

            new_ws = ws_res.data[0]

            # Enforce creator as OWNER in workspace_members
            client.table("workspace_members").insert({
                "workspace_id": new_ws["id"],
                "user_id": user_id,
                "role": "owner"
            }).execute()

            new_ws["member_role"] = "owner"
            new_ws["member_count"] = 1
            return WorkspaceOut(**new_ws)
        except (ConflictException, BadRequestException, ForbiddenException, NotFoundException):
            raise
        except Exception as e:
            print(f"[!] create_workspace exception: {e}")
            err_str = str(e).lower()
            if "duplicate" in err_str or "unique" in err_str or "already exists" in err_str:
                raise ConflictException(f"A workspace named '{payload.name}' already exists.")
            raise BadRequestException(f"Failed to create workspace: {str(e)}")

    @staticmethod
    def get_workspace_by_id(workspace_id: str, user_id: str) -> WorkspaceOut:
        client = get_supabase_admin_client()
        if client is None:
            ws_data = _mock_workspaces.get(workspace_id)
            if not ws_data:
                raise NotFoundException("Workspace not found")
            m = next((x for x in _mock_members if x["workspace_id"] == workspace_id and x["user_id"] == user_id), None)
            if not m:
                raise ForbiddenException("You are not a member of this workspace")
            out = dict(ws_data)
            out["member_role"] = m["role"]
            out["member_count"] = sum(1 for x in _mock_members if x["workspace_id"] == workspace_id)
            return WorkspaceOut(**out)

        ws_res = client.table("workspaces").select("*").eq("id", workspace_id).execute()
        if not ws_res.data:
            raise NotFoundException("Workspace not found")

        ws = ws_res.data[0]

        # Fetch member role
        role_res = client.table("workspace_members") \
            .select("role") \
            .eq("workspace_id", workspace_id) \
            .eq("user_id", user_id) \
            .execute()
        if not role_res.data:
            raise ForbiddenException("You are not a member of this workspace")

        ws["member_role"] = role_res.data[0]["role"]

        m_count = client.table("workspace_members").select("id", count="exact").eq("workspace_id", workspace_id).execute()
        ws["member_count"] = m_count.count or 1
        return WorkspaceOut(**ws)

    @staticmethod
    def update_workspace(workspace_id: str, payload: WorkspaceUpdate, caller_role: str) -> WorkspaceOut:
        if caller_role not in ["owner", "admin"]:
            raise ForbiddenException("Only workspace owners and admins can update workspace details")

        client = get_supabase_admin_client()
        now = datetime.utcnow().isoformat() + "Z"

        if client is None:
            ws_data = _mock_workspaces.get(workspace_id)
            if not ws_data:
                raise NotFoundException("Workspace not found")
            if payload.name is not None:
                ws_data["name"] = payload.name
                ws_data["slug"] = WorkspaceService._slugify(payload.name)
            if payload.description is not None:
                ws_data["description"] = payload.description
            ws_data["updated_at"] = now
            out = dict(ws_data)
            out["member_role"] = caller_role
            return WorkspaceOut(**out)

        update_fields = {}
        if payload.name is not None:
            update_fields["name"] = payload.name
            update_fields["slug"] = WorkspaceService._slugify(payload.name)
        if payload.description is not None:
            update_fields["description"] = payload.description

        if not update_fields:
            return WorkspaceService.get_workspace_by_id(workspace_id, "")

        res = client.table("workspaces").update(update_fields).eq("id", workspace_id).execute()
        if not res.data:
            raise NotFoundException("Workspace not found")

        updated = res.data[0]
        updated["member_role"] = caller_role
        return WorkspaceOut(**updated)

    @staticmethod
    def delete_workspace(workspace_id: str, caller_role: str):
        global _mock_members
        if caller_role != "owner":
            raise ForbiddenException("Only the workspace owner can delete the workspace")

        client = get_supabase_admin_client()
        if client is None:
            if workspace_id in _mock_workspaces:
                del _mock_workspaces[workspace_id]
                _mock_members = [m for m in _mock_members if m["workspace_id"] != workspace_id]
            return

        client.table("workspaces").delete().eq("id", workspace_id).execute()

    @staticmethod
    def list_members(workspace_id: str) -> List[WorkspaceMemberOut]:
        client = get_supabase_admin_client()
        if client is None:
            res = []
            for m in _mock_members:
                if m["workspace_id"] == workspace_id:
                    res.append(WorkspaceMemberOut(
                        id=m["id"],
                        workspace_id=m["workspace_id"],
                        user_id=m["user_id"],
                        role=m["role"],
                        email=m.get("email", "user@nexora.ai"),
                        full_name=m.get("full_name", "Team Member"),
                        avatar_url=m.get("avatar_url"),
                        joined_at=m.get("joined_at", datetime.utcnow())
                    ))
            return res

        res = client.table("workspace_members") \
            .select("id, workspace_id, user_id, role, joined_at, profiles(email, full_name, avatar_url)") \
            .eq("workspace_id", workspace_id) \
            .execute()

        members = []
        for row in (res.data or []):
            p = row.get("profiles") or {}
            members.append(WorkspaceMemberOut(
                id=row["id"],
                workspace_id=row["workspace_id"],
                user_id=row["user_id"],
                role=row["role"],
                email=p.get("email"),
                full_name=p.get("full_name"),
                avatar_url=p.get("avatar_url"),
                joined_at=row["joined_at"]
            ))
        return members

    @staticmethod
    def add_member(
        workspace_id: str,
        email: str,
        role: str,
        caller_role: str
    ) -> WorkspaceMemberOut:
        if caller_role not in ["owner", "admin"]:
            raise ForbiddenException("Only owners and admins can invite members")

        if role == "owner":
            raise ForbiddenException("Cannot add a new member as owner")

        client = get_supabase_admin_client()
        now = datetime.utcnow().isoformat() + "Z"

        if client is None:
            # Check existing member
            for m in _mock_members:
                if m["workspace_id"] == workspace_id and m.get("email") == email:
                    raise ConflictException("User is already a member of this workspace")

            new_m = {
                "id": f"m-{uuid.uuid4()}",
                "workspace_id": workspace_id,
                "user_id": f"u-{uuid.uuid4()}",
                "role": role,
                "joined_at": now,
                "email": email,
                "full_name": email.split("@")[0].capitalize()
            }
            _mock_members.append(new_m)
            return WorkspaceMemberOut(**new_m)

        # 1. Lookup user profile by email
        prof_res = client.table("profiles").select("*").eq("email", email).execute()
        if not prof_res.data:
            raise NotFoundException(f"No registered user found with email '{email}'")

        target_user = prof_res.data[0]

        # 2. Check existing membership
        exist_res = client.table("workspace_members") \
            .select("id") \
            .eq("workspace_id", workspace_id) \
            .eq("user_id", target_user["id"]) \
            .execute()

        if exist_res.data:
            raise ConflictException("User is already a member of this workspace")

        # 3. Add membership
        ins_res = client.table("workspace_members").insert({
            "workspace_id": workspace_id,
            "user_id": target_user["id"],
            "role": role
        }).execute()

        if not ins_res.data:
            raise BadRequestException("Failed to add member to workspace")

        row = ins_res.data[0]
        return WorkspaceMemberOut(
            id=row["id"],
            workspace_id=row["workspace_id"],
            user_id=row["user_id"],
            role=row["role"],
            email=target_user.get("email"),
            full_name=target_user.get("full_name"),
            avatar_url=target_user.get("avatar_url"),
            joined_at=row["joined_at"]
        )

    @staticmethod
    def update_member_role(
        workspace_id: str,
        member_id: str,
        new_role: str,
        caller_id: str,
        caller_role: str
    ) -> WorkspaceMemberOut:
        if caller_role not in ["owner", "admin"]:
            raise ForbiddenException("Only owners and admins can update member roles")

        if new_role == "owner":
            raise ForbiddenException("Cannot promote a member to owner")

        client = get_supabase_admin_client()

        if client is None:
            target = next((m for m in _mock_members if m["id"] == member_id and m["workspace_id"] == workspace_id), None)
            if not target:
                raise NotFoundException("Member not found in workspace")
            if target["role"] == "owner":
                raise ForbiddenException("Workspace owner's role cannot be modified")
            if caller_role == "admin" and target["role"] == "admin":
                raise ForbiddenException("Admins cannot modify the role of another admin")

            target["role"] = new_role
            return WorkspaceMemberOut(**target)

        # Live DB lookup
        m_res = client.table("workspace_members").select("*, profiles(email, full_name, avatar_url)").eq("id", member_id).eq("workspace_id", workspace_id).execute()
        if not m_res.data:
            raise NotFoundException("Member not found in workspace")

        target = m_res.data[0]

        if target["role"] == "owner":
            raise ForbiddenException("Workspace owner's role cannot be modified")

        if caller_role == "admin" and target["role"] == "admin":
            raise ForbiddenException("Admins cannot modify the role of another admin")

        upd_res = client.table("workspace_members").update({"role": new_role}).eq("id", member_id).execute()
        if not upd_res.data:
            raise BadRequestException("Failed to update member role")

        updated_row = upd_res.data[0]
        p = target.get("profiles") or {}
        return WorkspaceMemberOut(
            id=updated_row["id"],
            workspace_id=updated_row["workspace_id"],
            user_id=updated_row["user_id"],
            role=updated_row["role"],
            email=p.get("email"),
            full_name=p.get("full_name"),
            avatar_url=p.get("avatar_url"),
            joined_at=updated_row["joined_at"]
        )

    @staticmethod
    def remove_member(
        workspace_id: str,
        member_id: str,
        caller_id: str,
        caller_role: str
    ):
        global _mock_members
        client = get_supabase_admin_client()

        if client is None:
            target = next((m for m in _mock_members if m["id"] == member_id and m["workspace_id"] == workspace_id), None)
            if not target:
                raise NotFoundException("Member not found in workspace")
            if target["role"] == "owner":
                raise ForbiddenException("The workspace owner cannot be removed")

            is_self = (target["user_id"] == caller_id)
            if not is_self and caller_role == "member":
                raise ForbiddenException("Members cannot remove other users")
            if not is_self and caller_role == "admin" and target["role"] in ["admin", "owner"]:
                raise ForbiddenException("Admins cannot remove other admins or owners")

            _mock_members = [m for m in _mock_members if m["id"] != member_id]
            return

        m_res = client.table("workspace_members").select("*").eq("id", member_id).eq("workspace_id", workspace_id).execute()
        if not m_res.data:
            raise NotFoundException("Member not found in workspace")

        target = m_res.data[0]

        if target["role"] == "owner":
            raise ForbiddenException("The workspace owner cannot be removed")

        is_self = (target["user_id"] == caller_id)
        if not is_self and caller_role == "member":
            raise ForbiddenException("Members cannot remove other users from workspace")
        if not is_self and caller_role == "admin" and target["role"] in ["admin", "owner"]:
            raise ForbiddenException("Admins cannot remove other admins or owners")

        client.table("workspace_members").delete().eq("id", member_id).execute()
