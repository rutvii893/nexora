"""
Notes Management Service
Handles Notes CRUD, Tagging, and Markdown Plaintext Extraction.
"""
import re
import uuid
from typing import List, Optional
from app.db.supabase_client import get_supabase_admin_client
from app.models.note import NoteCreate, NoteUpdate, NoteOut, TagOut
from app.core.exceptions import NotFoundException

class NoteService:
    @staticmethod
    def _strip_markdown(md_text: str) -> str:
        """Removes markdown syntax symbols to extract clean plain text for full-text search."""
        text = re.sub(r"(\*\*|__)(.*?)\1", r"\2", md_text)
        text = re.sub(r"(\*|_)(.*?)\1", r"\2", text)
        text = re.sub(r"\[(.*?)\]\(.*?\)", r"\1", text)
        text = re.sub(r"#+\s*", "", text)
        text = re.sub(r"`{1,3}.*?`{1,3}", "", text, flags=re.DOTALL)
        return text.strip()

    @staticmethod
    def list_notes(
        workspace_id: str,
        tag_id: Optional[str] = None,
        is_pinned: Optional[bool] = None,
        search_query: Optional[str] = None
    ) -> List[NoteOut]:
        client = get_supabase_admin_client()
        if client is None:
            return []

        query = client.table("notes") \
            .select("*, note_tags(tags(*))") \
            .eq("workspace_id", workspace_id) \
            .eq("is_archived", False) \
            .order("is_pinned", desc=True) \
            .order("updated_at", desc=True)

        if is_pinned is not None:
            query = query.eq("is_pinned", is_pinned)

        if search_query:
            query = query.ilike("title", f"%{search_query}%")

        res = query.execute()
        notes_out = []

        for row in (res.data or []):
            tags = []
            for nt in (row.get("note_tags") or []):
                t = nt.get("tags")
                if t:
                    tags.append(TagOut(**t))

            row_data = dict(row)
            row_data["tags"] = tags
            notes_out.append(NoteOut(**row_data))

        return notes_out

    @staticmethod
    def create_note(workspace_id: str, author_id: str, payload: NoteCreate) -> NoteOut:
        client = get_supabase_admin_client()
        plain_text = NoteService._strip_markdown(payload.content_markdown)

        if client is None:
            note_id = str(uuid.uuid4())
            return NoteOut(
                id=note_id,
                workspace_id=workspace_id,
                author_id=author_id,
                title=payload.title,
                content_markdown=payload.content_markdown,
                content_plain=plain_text,
                is_pinned=payload.is_pinned,
                is_archived=payload.is_archived,
                tags=[],
                created_at="2026-09-26T00:00:00Z",
                updated_at="2026-09-26T00:00:00Z"
            )

        res = client.table("notes").insert({
            "workspace_id": workspace_id,
            "author_id": author_id,
            "title": payload.title,
            "content_markdown": payload.content_markdown,
            "content_plain": plain_text,
            "is_pinned": payload.is_pinned,
            "is_archived": payload.is_archived
        }).execute()

        new_note = res.data[0]

        # Attach tags if supplied
        if payload.tag_ids:
            for tid in payload.tag_ids:
                client.table("note_tags").insert({"note_id": new_note["id"], "tag_id": tid}).execute()

        new_note["tags"] = []
        return NoteOut(**new_note)

    @staticmethod
    def get_note(workspace_id: str, note_id: str) -> NoteOut:
        client = get_supabase_admin_client()
        if client is None:
            raise NotFoundException("Note not found")

        res = client.table("notes") \
            .select("*, note_tags(tags(*))") \
            .eq("id", note_id) \
            .eq("workspace_id", workspace_id) \
            .execute()

        if not res.data:
            raise NotFoundException("Note not found")

        row = res.data[0]
        tags = [TagOut(**nt["tags"]) for nt in (row.get("note_tags") or []) if nt.get("tags")]
        row["tags"] = tags
        return NoteOut(**row)

    @staticmethod
    def update_note(workspace_id: str, note_id: str, payload: NoteUpdate) -> NoteOut:
        client = get_supabase_admin_client()
        if client is None:
            raise NotFoundException("Note not found")

        update_dict = {}
        if payload.title is not None:
            update_dict["title"] = payload.title
        if payload.content_markdown is not None:
            update_dict["content_markdown"] = payload.content_markdown
            update_dict["content_plain"] = NoteService._strip_markdown(payload.content_markdown)
        if payload.is_pinned is not None:
            update_dict["is_pinned"] = payload.is_pinned
        if payload.is_archived is not None:
            update_dict["is_archived"] = payload.is_archived

        if update_dict:
            client.table("notes").update(update_dict).eq("id", note_id).eq("workspace_id", workspace_id).execute()

        return NoteService.get_note(workspace_id, note_id)

    @staticmethod
    def delete_note(workspace_id: str, note_id: str) -> bool:
        client = get_supabase_admin_client()
        if client is None:
            return True
        client.table("notes").delete().eq("id", note_id).eq("workspace_id", workspace_id).execute()
        return True
