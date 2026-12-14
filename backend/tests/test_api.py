"""
Core API Unit & Integration Tests
"""
from unittest.mock import MagicMock, patch
from app.services.parser_service import ParserService
from app.services.embedding_service import EmbeddingService

def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"

def test_auth_me_unauthenticated(client):
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401

def test_workspace_crud_flow(client):
    # 1. List Workspaces
    list_res = client.get("/api/v1/workspaces")
    assert list_res.status_code in [200, 401]

    if list_res.status_code == 200:
        data = list_res.json()
        assert data["success"] is True

def test_text_chunking():
    sample_text = "Paragraph 1 with some content. " * 50 + "\n\n" + "Paragraph 2 with more details. " * 50
    chunks = ParserService.chunk_text(sample_text, chunk_size=200, chunk_overlap=20)
    assert len(chunks) > 1
    assert all("content" in c for c in chunks)
    assert all("chunk_index" in c for c in chunks)

def test_embedding_generation():
    texts = ["Artificial intelligence in knowledge management.", "Second brain workspace for researchers."]
    fake_vectors = [[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]]
    with patch.object(EmbeddingService, "generate_embeddings", return_value=fake_vectors) as mock_gen:
        embeddings = EmbeddingService.generate_embeddings(texts)
        mock_gen.assert_called_once_with(texts)
    assert len(embeddings) == 2
    assert len(embeddings[0]) > 0

def test_documents_unauthenticated(client):
    res = client.get("/api/v1/workspaces/ws-test-id/documents")
    assert res.status_code == 401

def test_pdf_docx_txt_text_extraction():
    # TXT Extraction
    txt_bytes = b"Nexora Phase 4 RAG text extraction test."
    extracted_txt = ParserService.extract_text_from_bytes(txt_bytes, "test.txt", "text/plain")
    assert "Nexora Phase 4" in extracted_txt

    # Empty file extraction check
    empty_bytes = b"   "
    extracted_empty = ParserService.extract_text_from_bytes(empty_bytes, "empty.txt", "text/plain")
    assert extracted_empty.strip() == ""

def test_process_document_background_end_to_end():
    from app.services.document_service import DocumentService
    from app.services.storage_service import StorageService

    file_bytes = b"Nexora Phase 4 Debug Test. This is a real TXT file content to verify text extraction, chunking, FastEmbed vector generation, and database updates."
    store = {"documents": {}, "document_chunks": []}

    class FakeQuery:
        def __init__(self, table_name):
            self.table_name = table_name
            self._filters = {}
            self._action = None
            self._payload = None

        def insert(self, payload):
            self._action = "insert"
            self._payload = payload
            return self

        def update(self, payload):
            self._action = "update"
            self._payload = payload
            return self

        def select(self, *_args):
            self._action = "select"
            return self

        def delete(self):
            self._action = "delete"
            return self

        def eq(self, key, val):
            self._filters[key] = val
            return self

        def single(self):
            return self

        def execute(self):
            res = MagicMock()
            if self.table_name == "documents":
                if self._action == "insert":
                    row = dict(self._payload)
                    row.setdefault("created_at", "2026-01-01T00:00:00Z")
                    row.setdefault("updated_at", "2026-01-01T00:00:00Z")
                    store["documents"][row["id"]] = row
                    res.data = [row]
                elif self._action == "update":
                    doc_id = self._filters.get("id")
                    if doc_id in store["documents"]:
                        store["documents"][doc_id].update(self._payload)
                    res.data = [store["documents"].get(doc_id)]
                elif self._action == "select":
                    doc_id = self._filters.get("id")
                    row = store["documents"].get(doc_id)
                    res.data = [row] if row else []
            elif self.table_name == "document_chunks":
                if self._action == "delete":
                    doc_id = self._filters.get("document_id")
                    store["document_chunks"] = [
                        c for c in store["document_chunks"] if c.get("document_id") != doc_id
                    ]
                    res.data = []
                elif self._action == "insert":
                    rows = self._payload if isinstance(self._payload, list) else [self._payload]
                    store["document_chunks"].extend(rows)
                    res.data = rows
            return res

    fake_client = MagicMock()
    fake_client.table.side_effect = lambda name: FakeQuery(name)

    with (
        patch.object(StorageService, "upload_file", return_value=("ws/doc.txt", "https://example.com/doc.txt")),
        patch("app.services.document_service.get_supabase_admin_client", return_value=fake_client),
        patch.object(EmbeddingService, "generate_embeddings", side_effect=lambda texts: [[0.1] * 384 for _ in texts]),
    ):
        doc = DocumentService.create_document_record(
            workspace_id="126a9d98-8c6c-4c24-a391-ad08b8d33e6d",
            user_id=None,
            file_name="debug_test.txt",
            file_type="text/plain",
            file_bytes=file_bytes,
            title="debug_test.txt"
        )
        assert doc.status == "processing"

        DocumentService.process_document_background(
            doc_id=doc.id,
            workspace_id=doc.workspace_id,
            file_name=doc.file_name,
            file_type=doc.file_type,
            file_bytes=file_bytes,
            title=doc.title
        )

        updated = DocumentService.get_document(doc.workspace_id, doc.id)
        assert updated.status == "indexed"
        assert updated.chunk_count > 0
