"""
AI Assistant, RAG Chat, and Study Summarization Endpoints
"""
from typing import Dict, Any
from fastapi import APIRouter, Depends, Path
from app.core.auth import get_current_user, AuthenticatedUser
from app.core.permissions import require_workspace_member, WorkspaceRole
from app.models.common import ApiResponse
from app.models.ai import ChatMessageCreate, SummarizeRequest, SummarizeResponse
from app.services.rag_service import RAGService
from app.services.note_service import NoteService
from app.services.parser_service import ParserService
from app.db.supabase_client import get_supabase_admin_client

router = APIRouter(prefix="/workspaces/{workspace_id}/ai", tags=["AI Assistant"])

@router.post("/chat", response_model=ApiResponse[Dict[str, Any]])
async def chat_with_workspace(
    workspace_id: str = Path(...),
    payload: ChatMessageCreate = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
    current_user: AuthenticatedUser = Depends(get_current_user)
):
    response = RAGService.generate_chat_response(
        workspace_id=workspace_id,
        user_query=payload.content,
        document_ids=payload.document_ids
    )
    return ApiResponse(data=response)

@router.post("/summarize", response_model=ApiResponse[SummarizeResponse])
async def summarize_content(
    workspace_id: str = Path(...),
    payload: SummarizeRequest = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    text_to_summarize = payload.custom_text or ""

    if payload.note_id:
        note = NoteService.get_note(workspace_id, payload.note_id)
        text_to_summarize = f"{note.title}\n\n{note.content_plain}"
    elif payload.document_id:
        client = get_supabase_admin_client()
        if client:
            chunks = client.table("document_chunks") \
                .select("content") \
                .eq("document_id", payload.document_id) \
                .order("chunk_index") \
                .limit(10) \
                .execute()
            if chunks.data:
                text_to_summarize = "\n\n".join([c["content"] for c in chunks.data])

    if not text_to_summarize.strip():
        text_to_summarize = "No text provided for summarization."

    res = RAGService.summarize_text(text_to_summarize, format_type=payload.format)
    return ApiResponse(data=res)
