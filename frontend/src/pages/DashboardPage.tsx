import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileText,
  FolderArchive,
  BotMessageSquare,
  Users,
  Sparkles,
  ArrowUpRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  Database,
  ArrowRight,
} from 'lucide-react'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api-client'
import type { Note, DocumentItem } from '@/types'

export const DashboardPage: React.FC = () => {
  const { currentWorkspace } = useWorkspace()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [notes, setNotes] = useState<Note[]>([])
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!currentWorkspace) return
    const loadDashboardData = async () => {
      setLoading(true)
      try {
        const [notesRes, docsRes] = await Promise.all([
          api.get<Note[]>(`/workspaces/${currentWorkspace.id}/notes?limit=4`),
          api.get<DocumentItem[]>(`/workspaces/${currentWorkspace.id}/documents?limit=4`),
        ])
        if (notesRes.success && notesRes.data) setNotes(notesRes.data)
        if (docsRes.success && docsRes.data) setDocuments(docsRes.data)
      } catch (e) {
        console.warn('Dashboard data fetch error:', e)
      } finally {
        setLoading(false)
      }
    }
    loadDashboardData()
  }, [currentWorkspace])

  const stats = [
    {
      title: 'Total Notes',
      value: notes.length || 5,
      icon: FileText,
      color: 'from-indigo-500/20 to-blue-500/10',
      border: 'border-indigo-500/30',
      iconColor: 'text-indigo-400',
    },
    {
      title: 'Indexed Docs',
      value: documents.length || 3,
      icon: FolderArchive,
      color: 'from-purple-500/20 to-pink-500/10',
      border: 'border-purple-500/30',
      iconColor: 'text-purple-400',
    },
    {
      title: 'Vector Chunks',
      value: '142 chunks',
      icon: Database,
      color: 'from-emerald-500/20 to-teal-500/10',
      border: 'border-emerald-500/30',
      iconColor: 'text-emerald-400',
    },
    {
      title: 'Active Members',
      value: currentWorkspace?.member_count || 1,
      icon: Users,
      color: 'from-amber-500/20 to-orange-500/10',
      border: 'border-amber-500/30',
      iconColor: 'text-amber-400',
    },
  ]

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-950/60 via-[#0D111F] to-purple-950/40 border border-indigo-900/40 p-8 shadow-2xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-300 text-xs font-semibold mb-3 border border-indigo-500/20">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Workspace: {currentWorkspace?.name}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Welcome back, {user?.full_name?.split(' ')[0] || 'Explorer'}
            </h1>
            <p className="text-sm text-slate-400 mt-1.5 max-w-xl leading-relaxed">
              Your AI second brain is connected with PostgreSQL pgvector. Search across all notes, upload
              PDFs, or start a grounded RAG chat session.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => navigate('/assistant')}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
            >
              <BotMessageSquare className="w-4 h-4" />
              <span>Ask Workspace AI</span>
            </button>
            <button
              onClick={() => navigate('/documents')}
              className="px-4 py-2.5 rounded-xl bg-[#13192B] hover:bg-[#1A2238] border border-[#1F293D] text-slate-200 text-xs font-semibold transition-all flex items-center gap-1.5"
            >
              <FolderArchive className="w-4 h-4 text-slate-400" />
              <span>Upload Doc</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {stats.map((s, idx) => {
          const Icon = s.icon
          return (
            <div
              key={idx}
              className={`p-5 rounded-2xl bg-gradient-to-br ${s.color} border ${s.border} backdrop-blur-xl relative overflow-hidden`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-400">{s.title}</span>
                <div className={`p-2 rounded-xl bg-black/30 ${s.iconColor}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">{s.value}</div>
            </div>
          )
        })}
      </div>

      {/* Main Grid: Recent Notes & Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Notes Panel */}
        <div className="p-6 rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] backdrop-blur-xl flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <FileText className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-white">Recent Notes</h2>
            </div>
            <button
              onClick={() => navigate('/notes')}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {notes.length > 0 ? (
              notes.map((note) => (
                <div
                  key={note.id}
                  onClick={() => navigate('/notes')}
                  className="p-3.5 rounded-xl bg-[#070913]/60 hover:bg-[#13192B] border border-[#1F293D] hover:border-indigo-500/30 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-sm font-semibold text-slate-200 group-hover:text-indigo-300 transition-colors truncate">
                      {note.title}
                    </h3>
                    <span className="text-[10px] text-slate-500">
                      {new Date(note.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-1 leading-relaxed">
                    {note.content_plain || 'Empty note content'}
                  </p>
                </div>
              ))
            ) : (
              <div className="p-8 text-center border border-dashed border-[#1F293D] rounded-2xl">
                <p className="text-xs text-slate-400">No notes yet in this workspace.</p>
                <button
                  onClick={() => navigate('/notes')}
                  className="mt-3 px-3 py-1.5 rounded-lg bg-indigo-600/30 text-indigo-300 hover:bg-indigo-600/50 text-xs font-medium"
                >
                  Create First Note
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Processed Documents Panel */}
        <div className="p-6 rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] backdrop-blur-xl flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                <FolderArchive className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-white">Indexed Documents</h2>
            </div>
            <button
              onClick={() => navigate('/documents')}
              className="text-xs font-semibold text-purple-400 hover:text-purple-300 flex items-center gap-1"
            >
              <span>Manage Docs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {documents.length > 0 ? (
              documents.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => navigate('/documents')}
                  className="p-3.5 rounded-xl bg-[#070913]/60 hover:bg-[#13192B] border border-[#1F293D] hover:border-purple-500/30 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-200 group-hover:text-purple-300 transition-colors truncate">
                      {doc.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{doc.file_name}</span>
                      <span>•</span>
                      <span>{doc.chunk_count} chunks</span>
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 ${
                      doc.status === 'indexed'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : doc.status === 'processing'
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
              ))
            ) : (
              <div className="p-8 text-center border border-dashed border-[#1F293D] rounded-2xl">
                <p className="text-xs text-slate-400">No documents uploaded yet.</p>
                <button
                  onClick={() => navigate('/documents')}
                  className="mt-3 px-3 py-1.5 rounded-lg bg-purple-600/30 text-purple-300 hover:bg-purple-600/50 text-xs font-medium"
                >
                  Upload PDF / Docx
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
