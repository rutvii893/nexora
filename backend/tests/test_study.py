"""
AI Study Mode Unit & API Tests (Phase 3B)
"""
from unittest.mock import MagicMock, patch
import pytest

from app.core.exceptions import BadRequestException
from app.models.study import (
    FlashcardGenerateRequest,
    QuizGenerateRequest,
    QuizQuestion,
    QuizSubmitRequest,
    RevisionNotesGenerateRequest,
)
from app.services.study_service import StudyService


def test_study_endpoints_unauthenticated(client):
    assert client.get("/api/v1/workspaces/ws-1/study/flashcards").status_code == 401
    assert client.get("/api/v1/workspaces/ws-1/study/progress").status_code == 401


def test_flashcard_generation_and_invalid_ai_json():
    req = FlashcardGenerateRequest(note_ids=["n1"], count=2)
    fake_ai = [
        {"question": "What is pgvector?", "answer": "A PostgreSQL extension for vector similarity.", "source_title": "DB Note"},
        {"question": "What is RAG?", "answer": "Retrieval-Augmented Generation.", "source_title": "DB Note"},
    ]

    with (
        patch.object(StudyService, "_collect_source_material", return_value=("pgvector context", ["DB Note"], "note")),
        patch.object(StudyService, "_call_ai_json", return_value=fake_ai),
        patch("app.services.study_service.get_supabase_admin_client", return_value=None),
    ):
        cards = StudyService.generate_flashcards("ws-1", "user-1", req)

    assert len(cards) == 2
    assert cards[0].question == "What is pgvector?"
    assert cards[0].status == "new"

    with pytest.raises(BadRequestException):
        StudyService._extract_json_payload("not valid json {{{")


def test_quiz_generation_and_scoring():
    req = QuizGenerateRequest(note_ids=["n1"], difficulty="medium", count=1)
    fake_quiz = [
        {
            "question": "Which index is used for pgvector?",
            "options": ["IVFFlat/HNSW", "B-Tree only", "Hash only", "None"],
            "correct_index": 0,
            "explanation": "pgvector supports IVFFlat and HNSW.",
            "source_title": "DB Note",
        }
    ]
    with (
        patch.object(StudyService, "_collect_source_material", return_value=("pgvector context", ["DB Note"], "note")),
        patch.object(StudyService, "_call_ai_json", return_value=fake_quiz),
    ):
        questions = StudyService.generate_quiz("ws-1", req)

    assert len(questions) == 1
    assert questions[0].correct_index == 0

    submit_req = QuizSubmitRequest(
        difficulty="medium",
        source_ids=["n1"],
        questions=[QuizQuestion(**questions[0].model_dump())],
        answers=[0],
    )
    with patch("app.services.study_service.get_supabase_admin_client", return_value=None):
        attempt = StudyService.submit_quiz_attempt("ws-1", "user-1", submit_req)

    assert attempt.score == 1
    assert attempt.total_questions == 1
    assert attempt.percentage == 100.0


def test_revision_notes_generation():
    req = RevisionNotesGenerateRequest(document_ids=["d1"])
    fake_notes = {
        "title": "Vector Search Summary",
        "summary": "Overview of vector search.",
        "definitions": [{"term": "Embedding", "definition": "Dense vector representation."}],
        "key_concepts": ["Cosine similarity"],
        "important_points": ["Normalize vectors"],
    }
    with (
        patch.object(StudyService, "_collect_source_material", return_value=("vector context", ["Doc 1"], "document")),
        patch.object(StudyService, "_call_ai_json", return_value=fake_notes),
        patch("app.services.study_service.get_supabase_admin_client", return_value=None),
    ):
        notes = StudyService.generate_revision_notes("ws-1", "user-1", req)

    assert notes.title == "Vector Search Summary"
    assert len(notes.definitions) == 1
    assert notes.key_concepts == ["Cosine similarity"]


def test_learning_progress_offline_defaults():
    with patch("app.services.study_service.get_supabase_admin_client", return_value=None):
        progress = StudyService.get_learning_progress("ws-1")
    assert progress.total_flashcards == 0
    assert progress.average_quiz_score == 0.0
