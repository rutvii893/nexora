-- ==============================================================================
-- 004_seed_data.sql
-- Seed template for testing and initial verification
-- ==============================================================================

-- Sample Tag entries (will be inserted dynamically by users / workspaces)
COMMENT ON TABLE public.workspaces IS 'Multi-tenant workspace container for Nexora';
COMMENT ON TABLE public.documents IS 'Uploaded and processed files (PDF, DOCX, TXT)';
COMMENT ON TABLE public.document_chunks IS 'Vectorized text chunks for RAG';
COMMENT ON TABLE public.notes IS 'Markdown and rich-text notes with tagging';
