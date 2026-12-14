"""
Note and Tag Schemas
"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field

class TagBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    color: Optional[str] = "#6366F1"

class TagOut(TagBase):
    id: str
    workspace_id: str
    created_at: datetime

class NoteBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content_markdown: str = ""
    is_pinned: bool = False
    is_archived: bool = False

class NoteCreate(NoteBase):
    tag_ids: Optional[List[str]] = []

class NoteUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    content_markdown: Optional[str] = None
    is_pinned: Optional[bool] = None
    is_archived: Optional[bool] = None
    tag_ids: Optional[List[str]] = None

class NoteOut(NoteBase):
    id: str
    workspace_id: str
    author_id: str
    content_plain: str
    tags: List[TagOut] = []
    created_at: datetime
    updated_at: datetime
