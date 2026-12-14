"""
Document and Chunk Schemas
"""
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

class DocumentBase(BaseModel):
    title: str
    file_name: str
    file_type: str
    file_size_bytes: int

class DocumentOut(DocumentBase):
    id: str
    workspace_id: str
    uploaded_by: Optional[str] = None
    storage_path: str
    status: str  # 'uploaded', 'processing', 'indexed', 'failed'
    error_message: Optional[str] = None
    chunk_count: int = 0
    metadata: Dict[str, Any] = {}
    created_at: datetime
    updated_at: datetime

class DocumentChunkOut(BaseModel):
    id: str
    document_id: str
    workspace_id: str
    chunk_index: int
    content: str
    token_count: Optional[int] = None
    metadata: Dict[str, Any] = {}
    created_at: datetime
