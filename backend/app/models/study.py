"""
Pydantic Schemas for AI Study Mode (Phase 3B)
"""
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


FlashcardStatus = Literal["new", "known", "needs_revision"]
QuizDifficulty = Literal["easy", "medium", "hard"]


class FlashcardGenerateRequest(BaseModel):
    note_ids: List[str] = Field(default_factory=list)
    document_ids: List[str] = Field(default_factory=list)
    count: int = Field(default=6, ge=1, le=20)


class FlashcardUpdate(BaseModel):
    question: Optional[str] = None
    answer: Optional[str] = None
    status: Optional[FlashcardStatus] = None


class FlashcardOut(BaseModel):
    id: str
    workspace_id: str
    source_type: str
    source_id: Optional[str] = None
    source_title: Optional[str] = None
    question: str
    answer: str
    status: FlashcardStatus = "new"
    review_count: int = 0
    last_reviewed_at: Optional[str] = None
    created_at: str
    updated_at: str


class QuizGenerateRequest(BaseModel):
    note_ids: List[str] = Field(default_factory=list)
    document_ids: List[str] = Field(default_factory=list)
    difficulty: QuizDifficulty = "medium"
    count: int = Field(default=5, ge=1, le=15)


class QuizQuestion(BaseModel):
    id: str
    question: str
    options: List[str] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    explanation: str
    source_title: Optional[str] = None


class QuizSubmitRequest(BaseModel):
    difficulty: QuizDifficulty
    source_ids: List[str] = Field(default_factory=list)
    questions: List[QuizQuestion]
    answers: List[int]


class QuizAttemptOut(BaseModel):
    id: str
    workspace_id: str
    difficulty: QuizDifficulty
    score: int
    total_questions: int
    percentage: float
    created_at: str


class RevisionNotesGenerateRequest(BaseModel):
    note_ids: List[str] = Field(default_factory=list)
    document_ids: List[str] = Field(default_factory=list)
    title: Optional[str] = None


class DefinitionItem(BaseModel):
    term: str
    definition: str


class RevisionNotesOut(BaseModel):
    id: str
    workspace_id: str
    title: str
    source_ids: List[str] = Field(default_factory=list)
    summary: str
    definitions: List[DefinitionItem] = Field(default_factory=list)
    key_concepts: List[str] = Field(default_factory=list)
    important_points: List[str] = Field(default_factory=list)
    created_at: str


class LearningProgressOut(BaseModel):
    total_flashcards: int
    cards_reviewed: int
    cards_known: int
    cards_needing_revision: int
    quiz_attempts: int
    average_quiz_score: float
    revision_notes_count: int
