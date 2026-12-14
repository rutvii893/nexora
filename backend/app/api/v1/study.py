"""
AI Study Mode API Endpoints (Phase 3B)
"""
from typing import List
from fastapi import APIRouter, Depends, Path

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.permissions import WorkspaceRole, require_workspace_member
from app.models.common import ApiResponse
from app.models.study import (
    FlashcardGenerateRequest,
    FlashcardOut,
    FlashcardUpdate,
    LearningProgressOut,
    QuizAttemptOut,
    QuizGenerateRequest,
    QuizQuestion,
    QuizSubmitRequest,
    RevisionNotesGenerateRequest,
    RevisionNotesOut,
)
from app.services.study_service import StudyService

router = APIRouter(prefix="/workspaces/{workspace_id}/study", tags=["AI Study Mode"])


@router.post("/flashcards/generate", response_model=ApiResponse[List[FlashcardOut]])
async def generate_flashcards(
    workspace_id: str = Path(...),
    payload: FlashcardGenerateRequest = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    cards = StudyService.generate_flashcards(workspace_id, current_user.id, payload)
    return ApiResponse(data=cards)


@router.get("/flashcards", response_model=ApiResponse[List[FlashcardOut]])
async def list_flashcards(
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    cards = StudyService.list_flashcards(workspace_id)
    return ApiResponse(data=cards)


@router.put("/flashcards/{flashcard_id}", response_model=ApiResponse[FlashcardOut])
async def update_flashcard(
    workspace_id: str = Path(...),
    flashcard_id: str = Path(...),
    payload: FlashcardUpdate = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    updated = StudyService.update_flashcard(workspace_id, flashcard_id, payload)
    return ApiResponse(data=updated)


@router.delete("/flashcards/{flashcard_id}", response_model=ApiResponse[bool])
async def delete_flashcard(
    workspace_id: str = Path(...),
    flashcard_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    deleted = StudyService.delete_flashcard(workspace_id, flashcard_id)
    return ApiResponse(data=deleted)


@router.post("/quizzes/generate", response_model=ApiResponse[List[QuizQuestion]])
async def generate_quiz(
    workspace_id: str = Path(...),
    payload: QuizGenerateRequest = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    questions = StudyService.generate_quiz(workspace_id, payload)
    return ApiResponse(data=questions)


@router.post("/quizzes/submit", response_model=ApiResponse[QuizAttemptOut])
async def submit_quiz_attempt(
    workspace_id: str = Path(...),
    payload: QuizSubmitRequest = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    attempt = StudyService.submit_quiz_attempt(workspace_id, current_user.id, payload)
    return ApiResponse(data=attempt)


@router.get("/quizzes/history", response_model=ApiResponse[List[QuizAttemptOut]])
async def list_quiz_history(
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    history = StudyService.list_quiz_history(workspace_id)
    return ApiResponse(data=history)


@router.post("/revision-notes/generate", response_model=ApiResponse[RevisionNotesOut])
async def generate_revision_notes(
    workspace_id: str = Path(...),
    payload: RevisionNotesGenerateRequest = ...,
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    notes = StudyService.generate_revision_notes(workspace_id, current_user.id, payload)
    return ApiResponse(data=notes)


@router.get("/revision-notes", response_model=ApiResponse[List[RevisionNotesOut]])
async def list_revision_notes(
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    notes = StudyService.list_revision_notes(workspace_id)
    return ApiResponse(data=notes)


@router.get("/progress", response_model=ApiResponse[LearningProgressOut])
async def get_learning_progress(
    workspace_id: str = Path(...),
    membership: dict = Depends(require_workspace_member(WorkspaceRole.MEMBER)),
):
    progress = StudyService.get_learning_progress(workspace_id)
    return ApiResponse(data=progress)
