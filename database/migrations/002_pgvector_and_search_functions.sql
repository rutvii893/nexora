-- ==============================================================================
-- 002_pgvector_and_search_functions.sql
-- Vector storage, document chunking, full-text search, and similarity match functions
-- ==============================================================================

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Document Chunks Table with Vector Embedding
-- Supports flexible dimensions (e.g. 384 for bge-small, 768 for Gemini, 1536 for OpenAI)
-- We default vector column with 384 dimensions for fastembed / configurable
CREATE TABLE IF NOT EXISTS public.document_chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    chunk_index INT NOT NULL,
    content TEXT NOT NULL,
    embedding vector(384),
    token_count INT,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chunks_workspace ON public.document_chunks(workspace_id);
CREATE INDEX IF NOT EXISTS idx_chunks_document ON public.document_chunks(document_id);

-- Cosine Distance HNSW Index for ultra-fast vector retrieval
CREATE INDEX IF NOT EXISTS idx_chunks_embedding_hnsw 
    ON public.document_chunks USING hnsw (embedding vector_cosine_ops);

-- 2. Full-Text Search TSVECTOR Columns and Triggers
ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS fts_vector tsvector
    GENERATED ALWAYS AS (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content_plain, ''))) STORED;

CREATE INDEX IF NOT EXISTS idx_notes_fts ON public.notes USING gin(fts_vector);

ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS fts_vector tsvector
    GENERATED ALWAYS AS (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(file_name, ''))) STORED;

CREATE INDEX IF NOT EXISTS idx_documents_fts ON public.documents USING gin(fts_vector);

-- 3. Stored Procedure: Match Document Chunks by Vector Cosine Similarity
CREATE OR REPLACE FUNCTION match_document_chunks(
    query_embedding vector(384),
    match_threshold float,
    match_count int,
    p_workspace_id uuid,
    p_document_ids uuid[] DEFAULT NULL
)
RETURNS TABLE (
    id uuid,
    document_id uuid,
    workspace_id uuid,
    chunk_index int,
    content text,
    metadata jsonb,
    similarity float,
    document_title text,
    file_name text
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        dc.id,
        dc.document_id,
        dc.workspace_id,
        dc.chunk_index,
        dc.content,
        dc.metadata,
        1 - (dc.embedding <=> query_embedding) AS similarity,
        d.title AS document_title,
        d.file_name AS file_name
    FROM public.document_chunks dc
    JOIN public.documents d ON dc.document_id = d.id
    WHERE dc.workspace_id = p_workspace_id
      AND (p_document_ids IS NULL OR dc.document_id = ANY(p_document_ids))
      AND 1 - (dc.embedding <=> query_embedding) > match_threshold
    ORDER BY dc.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- 4. Hybrid Search Function (Combining Keyword Full-Text Search and Metadata)
CREATE OR REPLACE FUNCTION hybrid_workspace_search(
    p_workspace_id uuid,
    query_text text,
    result_limit int DEFAULT 10
)
RETURNS TABLE (
    entity_type text,
    entity_id uuid,
    title text,
    snippet text,
    score float,
    created_at timestamptz
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    -- Notes Match
    (
        SELECT
            'note'::text AS entity_type,
            n.id AS entity_id,
            n.title AS title,
            SUBSTRING(n.content_plain FROM 1 FOR 200) AS snippet,
            ts_rank(n.fts_vector, plainto_tsquery('english', query_text))::float AS score,
            n.created_at
        FROM public.notes n
        WHERE n.workspace_id = p_workspace_id
          AND n.fts_vector @@ plainto_tsquery('english', query_text)
    )
    UNION ALL
    -- Documents Match
    (
        SELECT
            'document'::text AS entity_type,
            d.id AS entity_id,
            d.title AS title,
            d.file_name AS snippet,
            ts_rank(d.fts_vector, plainto_tsquery('english', query_text))::float AS score,
            d.created_at
        FROM public.documents d
        WHERE d.workspace_id = p_workspace_id
          AND d.fts_vector @@ plainto_tsquery('english', query_text)
    )
    ORDER BY score DESC
    LIMIT result_limit;
END;
$$;
