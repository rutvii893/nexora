import React, { useState, useEffect } from 'react'
import {
  FileText,
  Plus,
  Pin,
  Trash2,
  Tag as TagIcon,
  Check,
  Search,
  Eye,
  Edit3,
  Sparkles,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { useWorkspace } from '@/context/WorkspaceContext'
import { api } from '@/lib/api-client'
import type { Note } from '@/types'

export const NotesPage: React.FC = () => {
  const { currentWorkspace } = useWorkspace()
  const [notes, setNotes] = useState<Note[]>([])
  const [selectedNote, setSelectedNote] = useState<Note | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [isEditing, setIsEditing] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)

  // Local state for current active note editor
  const [editTitle, setEditTitle] = useState('')
  const [editMarkdown, setEditMarkdown] = useState('')
  const [editPinned, setEditPinned] = useState(false)

  const fetchNotes = async () => {
    if (!currentWorkspace) return
    setLoading(true)
    try {
      const res = await api.get<Note[]>(`/workspaces/${currentWorkspace.id}/notes`)
      if (res.success && res.data && res.data.length > 0) {
        setNotes(res.data)
        if (!selectedNote || !res.data.find((n) => n.id === selectedNote.id)) {
          selectNote(res.data[0])
        }
      } else {
        // Sample starter note
        const starterNote: Note = {
          id: 'note-1',
          workspace_id: currentWorkspace.id,
          author_id: 'user-1',
          title: 'Welcome to Nexora Knowledge Vault',
          content_markdown:
            '# Welcome to Nexora\n\nThis is your private AI-connected second brain.\n\n### Key Capabilities:\n- **Markdown Support**: Full formatting with headers, lists, code snippets, and tables.\n- **Vector Embeddings**: Every note is vectorized for instantaneous semantic discovery.\n- **AI Assistant**: Query your notes directly from the Assistant tab with verified source citations.',
          content_plain: 'Welcome to Nexora. This is your private AI-connected second brain...',
          is_pinned: true,
          is_archived: false,
          tags: [{ id: 't1', workspace_id: currentWorkspace.id, name: 'Guide', color: '#6366F1', created_at: '' }],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
        setNotes([starterNote])
        selectNote(starterNote)
      }
    } catch (e) {
      console.warn('Failed to fetch notes:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotes()
  }, [currentWorkspace])

  const selectNote = (note: Note) => {
    setSelectedNote(note)
    setEditTitle(note.title)
    setEditMarkdown(note.content_markdown)
    setEditPinned(note.is_pinned)
  }

  const handleCreateNewNote = async () => {
    if (!currentWorkspace) return
    const newNotePayload = {
      title: 'Untitled Note',
      content_markdown: '# Untitled Note\n\nStart writing your thoughts or research...',
      is_pinned: false,
    }

    try {
      const res = await api.post<Note>(`/workspaces/${currentWorkspace.id}/notes`, newNotePayload)
      if (res.success && res.data) {
        setNotes([res.data, ...notes])
        selectNote(res.data)
      } else {
        const fallbackNote: Note = {
          id: `note-${Date.now()}`,
          workspace_id: currentWorkspace.id,
          author_id: 'local-user',
          title: 'Untitled Note',
          content_markdown: '# Untitled Note\n\nStart writing your thoughts or research...',
          content_plain: 'Untitled Note. Start writing your thoughts or research...',
          is_pinned: false,
          is_archived: false,
          tags: [],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
        setNotes([fallbackNote, ...notes])
        selectNote(fallbackNote)
      }
    } catch {
      // Fallback
    }
  }

  const handleSave = async () => {
    if (!selectedNote || !currentWorkspace) return
    setSaving(true)
    try {
      await api.put(`/workspaces/${currentWorkspace.id}/notes/${selectedNote.id}`, {
        title: editTitle,
        content_markdown: editMarkdown,
        is_pinned: editPinned,
      })

      const updated = notes.map((n) =>
        n.id === selectedNote.id
          ? { ...n, title: editTitle, content_markdown: editMarkdown, is_pinned: editPinned }
          : n
      )
      setNotes(updated)
    } catch (e) {
      console.warn('Save note failed:', e)
    } finally {
      setTimeout(() => setSaving(false), 300)
    }
  }

  const handleDelete = async (noteId: string) => {
    if (!currentWorkspace) return
    await api.delete(`/workspaces/${currentWorkspace.id}/notes/${noteId}`)
    const remaining = notes.filter((n) => n.id !== noteId)
    setNotes(remaining)
    if (selectedNote?.id === noteId) {
      setSelectedNote(remaining[0] || null)
      if (remaining[0]) selectNote(remaining[0])
    }
  }

  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content_markdown.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="h-[calc(100vh-8.5rem)] flex gap-6">
      {/* Left Column: Note List */}
      <div className="w-80 flex flex-col rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] overflow-hidden shrink-0">
        {/* Header */}
        <div className="p-4 border-b border-[#1F293D] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-400" />
              <span>Notes Vault</span>
            </h2>
            <button
              onClick={handleCreateNewNote}
              className="p-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/30 transition-all"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#070913] border border-[#1F293D] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>
        </div>

        {/* Notes Items */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {filteredNotes.map((note) => (
            <div
              key={note.id}
              onClick={() => selectNote(note)}
              className={`p-3 rounded-2xl cursor-pointer transition-all border group ${
                selectedNote?.id === note.id
                  ? 'bg-indigo-600/20 border-indigo-500/40 text-white shadow-sm'
                  : 'bg-[#070913]/50 border-[#1F293D] text-slate-400 hover:bg-[#13192B] hover:text-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className="text-xs font-semibold text-slate-200 truncate group-hover:text-indigo-300">
                  {note.title || 'Untitled Note'}
                </h3>
                {note.is_pinned && <Pin className="w-3 h-3 text-indigo-400 shrink-0" />}
              </div>
              <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                {note.content_markdown.replace(/#+/g, '').trim() || 'No content yet...'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Column: Note Editor & Markdown Preview */}
      <div className="flex-1 flex flex-col rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] overflow-hidden">
        {selectedNote ? (
          <>
            {/* Editor Toolbar */}
            <div className="px-6 py-4 border-b border-[#1F293D] flex items-center justify-between gap-4 bg-[#070913]/50">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => {
                  setEditTitle(e.target.value)
                  handleSave()
                }}
                placeholder="Note Title"
                className="text-lg font-bold text-white bg-transparent focus:outline-none flex-1 truncate"
              />

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-500 mr-2">
                  {saving ? 'Saving...' : 'Saved'}
                </span>

                {/* View/Edit Toggle */}
                <div className="flex rounded-xl bg-[#13192B] p-1 border border-[#1F293D]">
                  <button
                    onClick={() => setIsEditing(true)}
                    className={`p-1.5 rounded-lg text-xs font-medium transition-all ${
                      isEditing ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setIsEditing(false)}
                    className={`p-1.5 rounded-lg text-xs font-medium transition-all ${
                      !isEditing ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  onClick={() => {
                    setEditPinned(!editPinned)
                    handleSave()
                  }}
                  className={`p-2 rounded-xl border transition-all ${
                    editPinned
                      ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                      : 'bg-[#13192B] border-[#1F293D] text-slate-400 hover:text-white'
                  }`}
                >
                  <Pin className="w-4 h-4" />
                </button>

                <button
                  onClick={() => handleDelete(selectedNote.id)}
                  className="p-2 rounded-xl bg-[#13192B] hover:bg-rose-500/20 border border-[#1F293D] hover:border-rose-500/30 text-slate-400 hover:text-rose-400 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Note Body Area */}
            <div className="flex-1 p-6 overflow-y-auto">
              {isEditing ? (
                <textarea
                  value={editMarkdown}
                  onChange={(e) => {
                    setEditMarkdown(e.target.value)
                    handleSave()
                  }}
                  placeholder="Type in Markdown format..."
                  className="w-full h-full bg-transparent text-slate-200 text-sm font-mono leading-relaxed focus:outline-none resize-none"
                />
              ) : (
                <div className="prose prose-invert max-w-none text-slate-200 text-sm leading-relaxed">
                  <ReactMarkdown>{editMarkdown}</ReactMarkdown>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
            <FileText className="w-12 h-12 mb-3 text-slate-600" />
            <p className="text-sm font-semibold text-slate-300">No Note Selected</p>
            <p className="text-xs text-slate-500 mt-1">Select a note from the left or create a new one.</p>
          </div>
        )}
      </div>
    </div>
  )
}
