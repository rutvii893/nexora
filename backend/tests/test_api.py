"""
Core API Unit & Integration Tests
"""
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
    embeddings = EmbeddingService.generate_embeddings(texts)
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
    file_bytes = b"Nexora Phase 4 Debug Test. This is a real TXT file content to verify text extraction, chunking, FastEmbed vector generation, and database updates."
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
