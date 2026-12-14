"""
Document Management & Vector Ingestion Service
"""
from datetime import datetime
import uuid
from typing import List, Optional, Any
from app.db.supabase_client import get_supabase_admin_client
from app.models.document import DocumentOut
from app.services.parser_service import ParserService
from app.services.embedding_service import EmbeddingService
from app.services.storage_service import StorageService
from app.core.exceptions import NotFoundException, BadRequestException, ForbiddenException

class DocumentService:
    @staticmethod
    def list_documents(workspace_id: str) -> List[DocumentOut]:
        client = get_supabase_admin_client()
        if client is None:
            return []

        res = client.table("documents") \
            .select("*") \
            .eq("workspace_id", workspace_id) \
            .order("created_at", desc=True) \
            .execute()

        return [DocumentOut(**row) for row in (res.data or [])]

    @staticmethod
    def get_document(workspace_id: str, document_id: str) -> DocumentOut:
        client = get_supabase_admin_client()
        if client is None:
            raise NotFoundException("Document not found")

        res = client.table("documents") \
            .select("*") \
            .eq("id", document_id) \
            .eq("workspace_id", workspace_id) \
            .execute()

        if not res.data or len(res.data) == 0:
            raise NotFoundException("Document not found in this workspace")

        return DocumentOut(**res.data[0])

    @staticmethod
    def get_download_url(workspace_id: str, document_id: str) -> str:
        client = get_supabase_admin_client()
        doc = DocumentService.get_document(workspace_id, document_id)
        if client is None or not doc.storage_path:
            return ""

        url = StorageService.get_download_url(doc.storage_path)
        if not url:
            raise NotFoundException("Document storage file not found")
        return url

    @staticmethod
    def create_document_record(
        workspace_id: str,
        user_id: str,
        file_name: str,
        file_type: str,
        file_bytes: bytes,
        title: Optional[str] = None
    ) -> DocumentOut:
        client = get_supabase_admin_client()
        doc_title = title or file_name

        # 1. Upload to Storage
        storage_path, _ = StorageService.upload_file(
            workspace_id=workspace_id,
            file_name=file_name,
            file_bytes=file_bytes,
            content_type=file_type
        )

        doc_id = str(uuid.uuid4())
        doc_record = {
            "id": doc_id,
            "workspace_id": workspace_id,
            "uploaded_by": user_id,
            "title": doc_title,
            "file_name": file_name,
            "file_type": file_type,
            "file_size_bytes": len(file_bytes),
            "storage_path": storage_path,
            "status": "processing",
            "chunk_count": 0,
            "metadata": {}
        }

        if client is not None:
            try:
                client.table("documents").insert(doc_record).execute()
            except Exception as insert_err:
                StorageService.delete_file(storage_path)
                raise BadRequestException(f"Failed to record document metadata: {insert_err}")

        return DocumentOut(
            id=doc_id,
            workspace_id=workspace_id,
            uploaded_by=user_id,
            title=doc_title,
            file_name=file_name,
            file_type=file_type,
            file_size_bytes=len(file_bytes),
            storage_path=storage_path,
            status="processing",
            error_message=None,
            chunk_count=0,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )

    @staticmethod
    def process_document_background(
        doc_id: str,
        workspace_id: str,
        file_name: str,
        file_type: str,
        file_bytes: bytes,
        title: str
    ):
        import traceback
        print(f"[NEXORA PROCESS] START document_id={doc_id} filename='{file_name}' bytes={len(file_bytes)}", flush=True)
        client = get_supabase_admin_client()

        try:
            # If file_bytes is empty, attempt to download from storage_path
            if not file_bytes:
                print(f"[NEXORA PROCESS] file_bytes is empty, downloading from Storage for doc_id={doc_id}", flush=True)
                doc_res = client.table("documents").select("storage_path").eq("id", doc_id).execute() if client else None
                if doc_res and doc_res.data:
                    storage_path = doc_res.data[0].get("storage_path")
                    if storage_path:
                        downloaded = StorageService.download_file_bytes(storage_path)
                        if downloaded:
                            file_bytes = downloaded

            # 1. Text Extraction
            print(f"[NEXORA PROCESS] extraction started for doc_id={doc_id}", flush=True)
            raw_text = ParserService.extract_text_from_bytes(file_bytes, file_name, file_type)
            print(f"[NEXORA PROCESS] extraction completed chars={len(raw_text)} for doc_id={doc_id}", flush=True)

            if not raw_text or not raw_text.strip():
                raise BadRequestException("Could not extract any readable text from document.")

            # 2. Text Chunking
            print(f"[NEXORA PROCESS] chunking started for doc_id={doc_id}", flush=True)
            chunks = ParserService.chunk_text(raw_text, chunk_size=500, chunk_overlap=50)
            print(f"[NEXORA PROCESS] chunking completed chunks={len(chunks)} for doc_id={doc_id}", flush=True)

            # 3. Delete old chunks if reprocessing
            if client is not None:
                print(f"[NEXORA PROCESS] clearing old chunks for doc_id={doc_id}", flush=True)
                client.table("document_chunks").delete().eq("document_id", doc_id).execute()

            if chunks:
                chunk_contents = [c["content"] for c in chunks]

                # 4. Generate Embeddings
                print(f"[NEXORA PROCESS] embedding started for {len(chunk_contents)} chunks doc_id={doc_id}", flush=True)
                embeddings = EmbeddingService.generate_embeddings(chunk_contents)
                print(f"[NEXORA PROCESS] embedding completed vectors={len(embeddings)} doc_id={doc_id}", flush=True)

                # 5. Insert Chunks with pgvector embeddings
                if client is not None:
                    print(f"[NEXORA PROCESS] database insertion started for doc_id={doc_id}", flush=True)
                    db_chunks = []
                    for i, (chunk, emb) in enumerate(zip(chunks, embeddings)):
                        db_chunks.append({
                            "document_id": doc_id,
                            "workspace_id": workspace_id,
                            "chunk_index": i,
                            "content": chunk["content"],
                            "token_count": chunk.get("token_count", 0),
                            "embedding": emb,
                            "metadata": {"file_name": file_name, "title": title}
                        })
                    client.table("document_chunks").insert(db_chunks).execute()
                    print(f"[NEXORA PROCESS] database insertion completed for doc_id={doc_id}", flush=True)

            # 6. Update Document Status to Indexed
            if client is not None:
                print(f"[NEXORA PROCESS] updating status to indexed for doc_id={doc_id}", flush=True)
                client.table("documents").update({
                    "status": "indexed",
                    "chunk_count": len(chunks),
                    "error_message": None
                }).eq("id", doc_id).execute()
                print(f"[NEXORA PROCESS] status updated to indexed for doc_id={doc_id}", flush=True)

            print(f"[NEXORA PROCESS] COMPLETE document_id={doc_id}", flush=True)

        except Exception as e:
            err_msg = str(e)
            print(f"[NEXORA PROCESS ERROR] doc_id={doc_id}: {err_msg}", flush=True)
            traceback.print_exc()

            if client is not None:
                try:
                    client.table("documents").update({
                        "status": "failed",
                        "error_message": err_msg
                    }).eq("id", doc_id).execute()
                    print(f"[NEXORA PROCESS] status updated to failed for doc_id={doc_id}", flush=True)
                except Exception as update_err:
                    print(f"[NEXORA PROCESS ERROR] Failed to set status=failed: {update_err}", flush=True)

    @staticmethod
    def reprocess_document(workspace_id: str, document_id: str, background_tasks: Any) -> DocumentOut:
        client = get_supabase_admin_client()
        doc = DocumentService.get_document(workspace_id, document_id)

        if client is not None:
            client.table("documents").update({
                "status": "processing",
                "error_message": None
            }).eq("id", document_id).execute()

        # Download file content for reprocessing
        # For simplicity, fallback empty bytes if download unavailable
        file_bytes = b""
        background_tasks.add_task(
            DocumentService.process_document_background,
            doc_id=document_id,
            workspace_id=workspace_id,
            file_name=doc.file_name,
            file_type=doc.file_type,
            file_bytes=file_bytes,
            title=doc.title
        )

        doc.status = "processing"
        return doc

    @staticmethod
    def process_and_ingest_document(
        workspace_id: str,
        user_id: str,
        file_name: str,
        file_type: str,
        file_bytes: bytes,
        title: Optional[str] = None
    ) -> DocumentOut:
        doc = DocumentService.create_document_record(workspace_id, user_id, file_name, file_type, file_bytes, title)
        DocumentService.process_document_background(doc.id, workspace_id, file_name, file_type, file_bytes, doc.title)
        return DocumentService.get_document(workspace_id, doc.id)

    @staticmethod
    def delete_document(workspace_id: str, document_id: str, user_id: str, user_role: str) -> bool:
        client = get_supabase_admin_client()
        if client is None:
            return True

        # Fetch document
        res = client.table("documents").select("*").eq("id", document_id).eq("workspace_id", workspace_id).execute()
        if not res.data or len(res.data) == 0:
            raise NotFoundException("Document not found in this workspace")

        doc = res.data[0]

        # Enforce RBAC: Owner & Admin can delete any document; Member can only delete document they uploaded
        if user_role not in ["owner", "admin"] and doc.get("uploaded_by") != user_id:
            raise ForbiddenException("You do not have permission to delete this document")

        # Delete file from Storage
        if doc.get("storage_path"):
            StorageService.delete_file(doc["storage_path"])

        # Delete database row (cascades to document_chunks via foreign key)
        client.table("documents").delete().eq("id", document_id).eq("workspace_id", workspace_id).execute()
        return True
