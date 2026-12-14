-- ==============================================================================
-- 003_rls_policies.sql
-- Row Level Security (RLS) policies for multi-tenant isolation in Nexora
-- ==============================================================================

-- Helper Function to check if auth.uid() is a member of a given workspace
CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.workspace_members
        WHERE workspace_id = p_workspace_id
          AND user_id = auth.uid()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper Function to check if auth.uid() is an admin or owner of a given workspace
CREATE OR REPLACE FUNCTION public.is_workspace_admin_or_owner(p_workspace_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.workspace_members
        WHERE workspace_id = p_workspace_id
          AND user_id = auth.uid()
          AND role IN ('owner', 'admin')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- 1. Profiles Policies
CREATE POLICY "Users can view all member profiles" ON public.profiles
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (id = auth.uid());

-- 2. Workspaces Policies
CREATE POLICY "Users can view workspaces they are members of" ON public.workspaces
    FOR SELECT USING (
        id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid())
        OR owner_id = auth.uid()
    );

CREATE POLICY "Authenticated users can create workspaces" ON public.workspaces
    FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners and Admins can update workspace" ON public.workspaces
    FOR UPDATE USING (public.is_workspace_admin_or_owner(id));

CREATE POLICY "Only Workspace Owners can delete workspace" ON public.workspaces
    FOR DELETE USING (owner_id = auth.uid());

-- 3. Workspace Members Policies
CREATE POLICY "Members can view other members in same workspace" ON public.workspace_members
    FOR SELECT USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Admins can add/update members" ON public.workspace_members
    FOR ALL USING (public.is_workspace_admin_or_owner(workspace_id));

-- 4. Documents & Document Chunks Policies
CREATE POLICY "Members can view workspace documents" ON public.documents
    FOR SELECT USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can upload documents" ON public.documents
    FOR INSERT WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can update documents they uploaded or if admin" ON public.documents
    FOR UPDATE USING (
        uploaded_by = auth.uid() OR public.is_workspace_admin_or_owner(workspace_id)
    );

CREATE POLICY "Members can delete documents they uploaded or if admin" ON public.documents
    FOR DELETE USING (
        uploaded_by = auth.uid() OR public.is_workspace_admin_or_owner(workspace_id)
    );

CREATE POLICY "Members can view workspace document chunks" ON public.document_chunks
    FOR SELECT USING (public.is_workspace_member(workspace_id));

-- 5. Notes Policies
CREATE POLICY "Members can view workspace notes" ON public.notes
    FOR SELECT USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can insert notes into workspace" ON public.notes
    FOR INSERT WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can update workspace notes" ON public.notes
    FOR UPDATE USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can delete their own notes or if admin" ON public.notes
    FOR DELETE USING (
        author_id = auth.uid() OR public.is_workspace_admin_or_owner(workspace_id)
    );

-- 6. Chat Sessions & Messages Policies
CREATE POLICY "Users can manage their own chat sessions" ON public.chat_sessions
    FOR ALL USING (user_id = auth.uid() AND public.is_workspace_member(workspace_id));

CREATE POLICY "Users can manage their own chat messages" ON public.chat_messages
    FOR ALL USING (
        session_id IN (SELECT id FROM public.chat_sessions WHERE user_id = auth.uid())
    );

-- 7. Tags Policies
CREATE POLICY "Members can view workspace tags" ON public.tags
    FOR SELECT USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can create workspace tags" ON public.tags
    FOR INSERT WITH CHECK (public.is_workspace_member(workspace_id));

-- 8. Activity Logs
CREATE POLICY "Members can view workspace activity logs" ON public.activity_logs
    FOR SELECT USING (public.is_workspace_member(workspace_id));
