"""
Workspace and Member Schemas
"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field

class WorkspaceBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=500)

class WorkspaceCreate(WorkspaceBase):
    slug: Optional[str] = None
    is_personal: bool = False

class WorkspaceUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=500)

class WorkspaceMemberOut(BaseModel):
    id: str
    workspace_id: str
    user_id: str
    role: str
    email: Optional[str] = None
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    joined_at: datetime

class MemberAdd(BaseModel):
    email: str = Field(..., pattern=r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")
    role: str = Field(default="member", pattern=r"^(admin|member)$")

class MemberRoleUpdate(BaseModel):
    role: str = Field(..., pattern=r"^(admin|member)$")

class WorkspaceOut(WorkspaceBase):
    id: str
    slug: str
    owner_id: str
    is_personal: bool
    created_at: datetime
    updated_at: datetime
    member_role: Optional[str] = None
    member_count: Optional[int] = 1
    document_count: Optional[int] = 0
    note_count: Optional[int] = 0

class InviteCreate(BaseModel):
    email: str = Field(..., pattern=r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")
    role: str = Field(default="member", pattern=r"^(admin|member)$")

class InviteOut(BaseModel):
    id: str
    workspace_id: str
    email: str
    role: str
    token: str
    status: str
    expires_at: datetime
    created_at: datetime
