"""
AI Study Mode Service (Phase 3B)
Generates grounded flashcards, quizzes, and revision notes from workspace notes & documents,
and tracks real learning progress in Supabase.
"""
import json
import re
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.config import settings
from app.core.exceptions import BadRequestException, NotFoundException
from app.db.supabase_client import get_supabase_admin_client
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


class StudyService:
    @staticmethod
    def _collect_source_material(
        workspace_id: str,
        note_ids: List[str],
        document_ids: List[str],
    ) -> Tuple[str, List[str], str]:
        """
        Fetches selected notes and document chunks strictly within workspace_id.
        Returns (combined_context_text, source_titles, primary_source_type).
        """
        if not note_ids and not document_ids:
            raise BadRequestException("Select at least one note or document to generate study material.")

        client = get_supabase_admin_client()
        if client is None:
            raise BadRequestException("Database client is not configured.")

        sections: List[str] = []
        source_titles: List[str] = []

        if note_ids:
            notes_res = (
                client.table("notes")
                .select("id, title, content")
                .eq("workspace_id", workspace_id)
                .in_("id", note_ids)
                .execute()
            )
            for n in (notes_res.data or []):
                title = n.get("title") or "Untitled Note"
                content = (n.get("content") or "").strip()
                if content:
                    source_titles.append(title)
                    sections.append(f"[Note: {title}]\n{content[:3000]}")

        if document_ids:
            docs_res = (
                client.table("documents")
                .select("id, title, file_name")
                .eq("workspace_id", workspace_id)
                .in_("id", document_ids)
                .execute()
            )
            doc_map = {d["id"]: (d.get("title") or d.get("file_name") or "Document") for d in (docs_res.data or [])}

            if doc_map:
                chunks_res = (
                    client.table("document_chunks")
                    .select("document_id, content, chunk_index")
                    .eq("workspace_id", workspace_id)
                    .in_("document_id", list(doc_map.keys()))
                    .order("chunk_index")
                    .limit(24)
                    .execute()
                )
                grouped: Dict[str, List[str]] = {}
                for c in (chunks_res.data or []):
                    grouped.setdefault(c["document_id"], []).append(c.get("content", ""))

                for doc_id, title in doc_map.items():
                    text = "\n".join(grouped.get(doc_id, [])).strip()
                    if text:
                        source_titles.append(title)
                        sections.append(f"[Document: {title}]\n{text[:3500]}")

        if not sections:
            raise BadRequestException("No readable content found in the selected notes or documents.")

        primary_type = "mixed" if (note_ids and document_ids) else ("note" if note_ids else "document")
        return "\n\n---\n\n".join(sections)[:12000], source_titles, primary_type

    @staticmethod
    def _extract_json_payload(raw_text: str) -> Any:
        cleaned = raw_text.strip()
        fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
        if fence_match:
            cleaned = fence_match.group(1).strip()
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError as exc:
            raise BadRequestException(f"AI returned invalid JSON format: {exc}")

    @staticmethod
    def _call_ai_json(system_prompt: str, user_prompt: str) -> Any:
        """
        Calls configured AI provider (Gemini -> Groq -> OpenAI) with retry on 429/503/timeout.
        """
        gemini_key = getattr(settings, "GEMINI_API_KEY", None)
        groq_key = getattr(settings, "GROQ_API_KEY", None)
        openai_key = getattr(settings, "OPENAI_API_KEY", None)

        last_error: Optional[str] = None

        if gemini_key:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}"
            payload = {
                "contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}],
                "generationConfig": {"temperature": 0.3, "responseMimeType": "application/json"},
            }
            for attempt in range(2):
                try:
                    with httpx.Client(timeout=30.0) as http:
                        resp = http.post(url, json=payload)
                    if resp.status_code in (429, 503):
                        last_error = f"AI provider temporarily unavailable ({resp.status_code}). Please retry."
                        time.sleep(1.0 * (attempt + 1))
                        continue
                    resp.raise_for_status()
                    data = resp.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    return StudyService._extract_json_payload(text)
                except httpx.TimeoutException:
                    last_error = "AI provider timed out. Please retry."
                except BadRequestException:
                    raise
                except Exception as exc:
                    last_error = f"AI provider error: {exc}"
                    break

        if groq_key:
            try:
                with httpx.Client(timeout=30.0) as http:
                    resp = http.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers={"Authorization": f"Bearer {groq_key}"},
                        json={
                            "model": "llama-3.3-70b-versatile",
                            "temperature": 0.3,
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                        },
                    )
                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"]
                return StudyService._extract_json_payload(text)
            except BadRequestException:
                raise
            except Exception as exc:
                last_error = f"Groq provider error: {exc}"

        if openai_key:
            try:
                with httpx.Client(timeout=30.0) as http:
                    resp = http.post(
                        "https://api.openai.com/v1/chat/completions",
                        headers={"Authorization": f"Bearer {openai_key}"},
                        json={
                            "model": "gpt-4o-mini",
                            "temperature": 0.3,
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                        },
                    )
                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"]
                return StudyService._extract_json_payload(text)
            except BadRequestException:
                raise
            except Exception as exc:
                last_error = f"OpenAI provider error: {exc}"

        raise BadRequestException(last_error or "No AI provider is configured. Set GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY.")

    # ------------------------------------------------------------------
    # Flashcards
    # ------------------------------------------------------------------
    @staticmethod
    def generate_flashcards(workspace_id: str, user_id: str, req: FlashcardGenerateRequest) -> List[FlashcardOut]:
        context, titles, primary_type = StudyService._collect_source_material(
            workspace_id, req.note_ids, req.document_ids
        )
        system_prompt = (
            "You are an expert study assistant. Generate flashcards strictly grounded in the provided source text. "
            "Do not invent facts. Return a JSON array of objects with keys: question, answer, source_title."
        )
        user_prompt = f"Create {req.count} concise study flashcards from this material:\n\n{context}"
        raw = StudyService._call_ai_json(system_prompt, user_prompt)
        if not isinstance(raw, list):
            raise BadRequestException("AI returned an unexpected flashcard format.")

        now = datetime.now(timezone.utc).isoformat()
        records = []
        for item in raw[: req.count]:
            if not isinstance(item, dict) or not item.get("question") or not item.get("answer"):
                continue
            records.append({
                "id": str(uuid.uuid4()),
                "workspace_id": workspace_id,
                "user_id": user_id,
                "source_type": primary_type,
                "source_id": (req.note_ids or req.document_ids)[0],
                "source_title": item.get("source_title") or (titles[0] if titles else "Workspace"),
                "question": str(item["question"]).strip(),
                "answer": str(item["answer"]).strip(),
                "status": "new",
                "review_count": 0,
                "created_at": now,
                "updated_at": now,
            })

        if not records:
            raise BadRequestException("AI did not return any valid flashcards.")

        client = get_supabase_admin_client()
        if client is not None:
            client.table("study_flashcards").insert(records).execute()

        return [FlashcardOut(**r) for r in records]

    @staticmethod
    def list_flashcards(workspace_id: str) -> List[FlashcardOut]:
        client = get_supabase_admin_client()
        if client is None:
            return []
        res = (
            client.table("study_flashcards")
            .select("*")
            .eq("workspace_id", workspace_id)
            .order("created_at", desc=True)
            .execute()
        )
        return [FlashcardOut(**row) for row in (res.data or [])]

    @staticmethod
    def update_flashcard(workspace_id: str, flashcard_id: str, payload: FlashcardUpdate) -> FlashcardOut:
        client = get_supabase_admin_client()
        if client is None:
            raise NotFoundException("Flashcard not found")

        existing = (
            client.table("study_flashcards")
            .select("*")
            .eq("id", flashcard_id)
            .eq("workspace_id", workspace_id)
            .execute()
        )
        if not existing.data:
            raise NotFoundException("Flashcard not found in this workspace")

        row = existing.data[0]
        updates: Dict[str, Any] = {"updated_at": datetime.now(timezone.utc).isoformat()}
        if payload.question is not None:
            updates["question"] = payload.question.strip()
        if payload.answer is not None:
            updates["answer"] = payload.answer.strip()
        if payload.status is not None:
            updates["status"] = payload.status
            updates["review_count"] = int(row.get("review_count", 0)) + 1
            updates["last_reviewed_at"] = datetime.now(timezone.utc).isoformat()

        res = (
            client.table("study_flashcards")
            .update(updates)
            .eq("id", flashcard_id)
            .eq("workspace_id", workspace_id)
            .execute()
        )
        updated_row = (res.data or [{**row, **updates}])[0]
        return FlashcardOut(**updated_row)

    @staticmethod
    def delete_flashcard(workspace_id: str, flashcard_id: str) -> bool:
        client = get_supabase_admin_client()
        if client is None:
            raise NotFoundException("Flashcard not found")
        res = (
            client.table("study_flashcards")
            .delete()
            .eq("id", flashcard_id)
            .eq("workspace_id", workspace_id)
            .execute()
        )
        if not res.data:
            raise NotFoundException("Flashcard not found in this workspace")
        return True

    # ------------------------------------------------------------------
    # Quizzes
    # ------------------------------------------------------------------
    @staticmethod
    def generate_quiz(workspace_id: str, req: QuizGenerateRequest) -> List[QuizQuestion]:
        context, titles, _ = StudyService._collect_source_material(
            workspace_id, req.note_ids, req.document_ids
        )
        system_prompt = (
            f"You are an expert quiz generator. Create {req.difficulty}-difficulty multiple-choice questions "
            "strictly grounded in the provided material. Return a JSON array of objects with keys: "
            "question, options (array of exactly 4 strings), correct_index (integer 0-3), explanation, source_title."
        )
        user_prompt = f"Generate {req.count} {req.difficulty} questions from:\n\n{context}"
        raw = StudyService._call_ai_json(system_prompt, user_prompt)
        if not isinstance(raw, list):
            raise BadRequestException("AI returned an unexpected quiz format.")

        questions: List[QuizQuestion] = []
        for idx, item in enumerate(raw[: req.count]):
            if not isinstance(item, dict):
                continue
            try:
                questions.append(
                    QuizQuestion(
                        id=f"q-{idx + 1}-{uuid.uuid4().hex[:6]}",
                        question=str(item["question"]).strip(),
                        options=[str(o).strip() for o in item["options"]],
                        correct_index=int(item["correct_index"]),
                        explanation=str(item.get("explanation", "")).strip(),
                        source_title=item.get("source_title") or (titles[0] if titles else "Workspace"),
                    )
                )
            except Exception:
                continue

        if not questions:
            raise BadRequestException("AI did not return any valid quiz questions.")
        return questions

    @staticmethod
    def submit_quiz_attempt(workspace_id: str, user_id: str, req: QuizSubmitRequest) -> QuizAttemptOut:
        if len(req.answers) != len(req.questions):
            raise BadRequestException("Number of answers must match number of questions.")

        total = len(req.questions)
        score = sum(1 for q, ans in zip(req.questions, req.answers) if ans == q.correct_index)
        now = datetime.now(timezone.utc).isoformat()
        attempt_id = str(uuid.uuid4())

        record = {
            "id": attempt_id,
            "workspace_id": workspace_id,
            "user_id": user_id,
            "difficulty": req.difficulty,
            "source_ids": req.source_ids,
            "questions": [q.model_dump() for q in req.questions],
            "score": score,
            "total_questions": total,
            "created_at": now,
        }

        client = get_supabase_admin_client()
        if client is not None:
            client.table("study_quiz_attempts").insert(record).execute()

        pct = round((score / total) * 100, 1) if total > 0 else 0.0
        return QuizAttemptOut(
            id=attempt_id,
            workspace_id=workspace_id,
            difficulty=req.difficulty,
            score=score,
            total_questions=total,
            percentage=pct,
            created_at=now,
        )

    @staticmethod
    def list_quiz_history(workspace_id: str) -> List[QuizAttemptOut]:
        client = get_supabase_admin_client()
        if client is None:
            return []
        res = (
            client.table("study_quiz_attempts")
            .select("id, workspace_id, difficulty, score, total_questions, created_at")
            .eq("workspace_id", workspace_id)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        out: List[QuizAttemptOut] = []
        for row in (res.data or []):
            total = int(row.get("total_questions", 0))
            score = int(row.get("score", 0))
            pct = round((score / total) * 100, 1) if total > 0 else 0.0
            out.append(
                QuizAttemptOut(
                    id=row["id"],
                    workspace_id=row["workspace_id"],
                    difficulty=row["difficulty"],
                    score=score,
                    total_questions=total,
                    percentage=pct,
                    created_at=row["created_at"],
                )
            )
        return out

    # ------------------------------------------------------------------
    # Revision Notes
    # ------------------------------------------------------------------
    @staticmethod
    def generate_revision_notes(workspace_id: str, user_id: str, req: RevisionNotesGenerateRequest) -> RevisionNotesOut:
        context, titles, _ = StudyService._collect_source_material(
            workspace_id, req.note_ids, req.document_ids
        )
        system_prompt = (
            "You are an academic study assistant. Create structured revision notes strictly grounded in the source text. "
            "Return a JSON object with keys: title (string), summary (string), "
            "definitions (array of {term, definition}), key_concepts (array of strings), important_points (array of strings)."
        )
        user_prompt = f"Generate concise revision notes from:\n\n{context}"
        raw = StudyService._call_ai_json(system_prompt, user_prompt)
        if not isinstance(raw, dict) or not raw.get("summary"):
            raise BadRequestException("AI returned an unexpected revision notes format.")

        now = datetime.now(timezone.utc).isoformat()
        note_id = str(uuid.uuid4())
        source_ids = req.note_ids + req.document_ids
        record = {
            "id": note_id,
            "workspace_id": workspace_id,
            "user_id": user_id,
            "title": req.title or raw.get("title") or (titles[0] if titles else "Revision Notes"),
            "source_ids": source_ids,
            "summary": str(raw["summary"]).strip(),
            "definitions": raw.get("definitions") or [],
            "key_concepts": raw.get("key_concepts") or [],
            "important_points": raw.get("important_points") or [],
            "created_at": now,
        }

        client = get_supabase_admin_client()
        if client is not None:
            client.table("study_revision_notes").insert(record).execute()

        return RevisionNotesOut(**record)

    @staticmethod
    def list_revision_notes(workspace_id: str) -> List[RevisionNotesOut]:
        client = get_supabase_admin_client()
        if client is None:
            return []
        res = (
            client.table("study_revision_notes")
            .select("*")
            .eq("workspace_id", workspace_id)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        return [RevisionNotesOut(**row) for row in (res.data or [])]

    # ------------------------------------------------------------------
    # Learning Progress
    # ------------------------------------------------------------------
    @staticmethod
    def get_learning_progress(workspace_id: str) -> LearningProgressOut:
        client = get_supabase_admin_client()
        if client is None:
            return LearningProgressOut(
                total_flashcards=0,
                cards_reviewed=0,
                cards_known=0,
                cards_needing_revision=0,
                quiz_attempts=0,
                average_quiz_score=0.0,
                revision_notes_count=0,
            )

        cards_res = (
            client.table("study_flashcards")
            .select("status, review_count")
            .eq("workspace_id", workspace_id)
            .execute()
        )
        cards = cards_res.data or []
        total_flashcards = len(cards)
        cards_reviewed = sum(1 for c in cards if int(c.get("review_count", 0)) > 0)
        cards_known = sum(1 for c in cards if c.get("status") == "known")
        cards_needing_revision = sum(1 for c in cards if c.get("status") == "needs_revision")

        quiz_res = (
            client.table("study_quiz_attempts")
            .select("score, total_questions")
            .eq("workspace_id", workspace_id)
            .execute()
        )
        attempts = quiz_res.data or []
        quiz_attempts = len(attempts)
        if quiz_attempts > 0:
            percentages = [
                (int(a.get("score", 0)) / int(a.get("total_questions", 1))) * 100
                for a in attempts
                if int(a.get("total_questions", 0)) > 0
            ]
            avg_score = round(sum(percentages) / len(percentages), 1) if percentages else 0.0
        else:
            avg_score = 0.0

        rev_res = (
            client.table("study_revision_notes")
            .select("id")
            .eq("workspace_id", workspace_id)
            .execute()
        )
        revision_notes_count = len(rev_res.data or [])

        return LearningProgressOut(
            total_flashcards=total_flashcards,
            cards_reviewed=cards_reviewed,
            cards_known=cards_known,
            cards_needing_revision=cards_needing_revision,
            quiz_attempts=quiz_attempts,
            average_quiz_score=avg_score,
            revision_notes_count=revision_notes_count,
        )
