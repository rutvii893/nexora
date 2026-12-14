"""
Search Schemas
"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel

class SearchResultItem(BaseModel):
    id: str
    entity_type: str  # 'note' | 'document' | 'chunk'
    title: str
    snippet: str
    score: float
    created_at: Optional[datetime] = None
    url: Optional[str] = None

class SearchResponse(BaseModel):
    query: str
    mode: str  # 'hybrid' | 'keyword' | 'semantic'
    total_results: int
    results: List[SearchResultItem]
