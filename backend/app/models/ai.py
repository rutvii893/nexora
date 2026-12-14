"""
AI Assistant, Chat, Citations, and Summarization Schemas
"""
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

class Citation(BaseModel):
    id: str
    document_id: Optional[str] = None
    document_title: Optional[str] = None
    chunk_index: Optional[int] = None
    snippet: str
    similarity: float

class ChatMessageCreate(BaseModel):
    content: str = Field(..., min_length=1)
    session_id: Optional[str] = None
    document_ids: Optional[List[str]] = None  # Optional filter by specific documents

class ChatMessageOut(BaseModel):
    id: str
    session_id: str
    sender: str  # 'user', 'assistant', 'system'
    content: str
    citations: List[Citation] = []
    metadata: Dict[str, Any] = {}
    created_at: datetime

class ChatSessionOut(BaseModel):
    id: str
    workspace_id: str
    user_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    messages: Optional[List[ChatMessageOut]] = []

class SummarizeRequest(BaseModel):
    document_id: Optional[str] = None
    note_id: Optional[str] = None
    custom_text: Optional[str] = None
    format: str = Field(default="executive", pattern=r"^(executive|bullets|study_notes|flashcards)$")

class SummarizeResponse(BaseModel):
    title: str
    summary: str
    key_points: List[str] = []
    flashcards: Optional[List[Dict[str, str]]] = None
