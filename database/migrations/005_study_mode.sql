-- ==============================================================================
-- 005_study_mode.sql
-- Nexora Phase 3B: AI Study Mode (Flashcards, Quiz Attempts, Revision Notes)
-- ==============================================================================

-- 1. Study Flashcards
CREATE TABLE IF NOT EXISTS public.study_flashcards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    source_type TEXT NOT NULL CHECK (source_type IN ('note', 'document', 'mixed')),
    source_id TEXT,
    source_title TEXT,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'known', 'needs_revision')),
    review_count INTEGER NOT NULL DEFAULT 0,
    last_reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_study_flashcards_workspace ON public.study_flashcards(workspace_id);
CREATE INDEX IF NOT EXISTS idx_study_flashcards_status ON public.study_flashcards(workspace_id, status);

-- 2. Study Quiz Attempts
CREATE TABLE IF NOT EXISTS public.study_quiz_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    source_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    score INTEGER NOT NULL DEFAULT 0,
    total_questions INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_study_quiz_attempts_workspace ON public.study_quiz_attempts(workspace_id);

-- 3. Study Revision Notes
CREATE TABLE IF NOT EXISTS public.study_revision_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    source_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    summary TEXT NOT NULL,
    definitions JSONB NOT NULL DEFAULT '[]'::jsonb,
    key_concepts JSONB NOT NULL DEFAULT '[]'::jsonb,
    important_points JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_study_revision_notes_workspace ON public.study_revision_notes(workspace_id);

-- 4. Row-Level Security
ALTER TABLE public.study_flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_revision_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workspace members can access study_flashcards"
ON public.study_flashcards FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = study_flashcards.workspace_id
          AND wm.user_id = auth.uid()
    )
);

CREATE POLICY "Workspace members can access study_quiz_attempts"
ON public.study_quiz_attempts FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = study_quiz_attempts.workspace_id
          AND wm.user_id = auth.uid()
    )
);

CREATE POLICY "Workspace members can access study_revision_notes"
ON public.study_revision_notes FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = study_revision_notes.workspace_id
          AND wm.user_id = auth.uid()
    )
);
