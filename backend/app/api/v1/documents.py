"""
Document Management & Upload Endpoints
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Path, UploadFile, File, Form, BackgroundTasks
from app.core.auth import get_current_user, AuthenticatedUser
from app.core.permissions import require_workspace_member, WorkspaceRole
from app.models.common import ApiResponse
from app.models.document import DocumentOut
from app.services.document_service import DocumentService
from app.core.exceptions import BadRequestException
from app.config import settings

router = APIRouter(prefix="/workspaces/{workspace_id}/documents", tags=["Documents"])

@router.get("", response_model=ApiResponse[List[DocumentOut]])
async def list_documents(
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    docs = DocumentService.list_documents(workspace_id)
    return ApiResponse(data=docs)

@router.get("/{document_id}", response_model=ApiResponse[DocumentOut])
async def get_document(
    workspace_id: str = Path(...),
    document_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    doc = DocumentService.get_document(workspace_id, document_id)
    return ApiResponse(data=doc)

@router.get("/{document_id}/download", response_model=ApiResponse[dict])
async def get_download_url(
    workspace_id: str = Path(...),
    document_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    download_url = DocumentService.get_download_url(workspace_id, document_id)
    return ApiResponse(data={"download_url": download_url})

@router.post("/upload", response_model=ApiResponse[DocumentOut])
async def upload_document(
    background_tasks: BackgroundTasks,
    workspace_id: str = Path(...),
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
    current_user: AuthenticatedUser = Depends(get_current_user)
):
    filename = file.filename or "uploaded_file"
    ext = f".{filename.split('.')[-1].lower()}" if "." in filename else ""

    allowed_exts = [".pdf", ".docx", ".txt", ".md"]
    if ext not in allowed_exts:
        raise BadRequestException(f"Unsupported file format '{ext}'. Allowed formats: {', '.join(allowed_exts)}")

    # Validate file size
    file_bytes = await file.read()
    if len(file_bytes) > settings.MAX_FILE_SIZE_BYTES:
        max_mb = int(settings.MAX_FILE_SIZE_BYTES / (1024 * 1024))
        raise BadRequestException(f"File size exceeds maximum allowed limit of {max_mb}MB")

    # Upload document file & save metadata ('processing')
    doc = DocumentService.create_document_record(
        workspace_id=workspace_id,
        user_id=current_user.id,
        file_name=filename,
        file_type=file.content_type or "application/octet-stream",
        file_bytes=file_bytes,
        title=title
    )

    # Queue background text extraction, chunking, and embedding generation
    background_tasks.add_task(
        DocumentService.process_document_background,
        doc_id=doc.id,
        workspace_id=workspace_id,
        file_name=filename,
        file_type=doc.file_type,
        file_bytes=file_bytes,
        title=doc.title
    )

    return ApiResponse(data=doc, message="Document uploaded and processing started")

@router.post("/{document_id}/reprocess", response_model=ApiResponse[DocumentOut])
async def reprocess_document(
    background_tasks: BackgroundTasks,
    workspace_id: str = Path(...),
    document_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER))
):
    doc = DocumentService.reprocess_document(
        workspace_id=workspace_id,
        document_id=document_id,
        background_tasks=background_tasks
    )
    return ApiResponse(data=doc, message="Document reprocessing scheduled")

@router.delete("/{document_id}", response_model=ApiResponse[bool])
async def delete_document(
    workspace_id: str = Path(...),
    document_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
    current_user: AuthenticatedUser = Depends(get_current_user)
):
    user_role = membership.get("role", "member")
    success = DocumentService.delete_document(workspace_id, document_id, current_user.id, user_role)
    return ApiResponse(data=success, message="Document deleted successfully")
