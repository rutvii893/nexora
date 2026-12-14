import React, { useState, useEffect } from 'react'
import { Settings as SettingsIcon, Sparkles, Database, Building2, Trash2, AlertCircle, Check } from 'lucide-react'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useNavigate } from 'react-router-dom'

export const SettingsPage: React.FC = () => {
  const { currentWorkspace, updateWorkspace, deleteWorkspace } = useWorkspace()
  const navigate = useNavigate()

  const [wsName, setWsName] = useState('')
  const [wsDesc, setWsDesc] = useState('')
  const [activeProvider, setActiveProvider] = useState('gemini')
  const [fastembedActive, setFastembedActive] = useState(true)
  const [saved, setSaved] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const isOwner = currentWorkspace?.member_role === 'owner'
  const isOwnerOrAdmin = currentWorkspace?.member_role === 'owner' || currentWorkspace?.member_role === 'admin'

  useEffect(() => {
    if (currentWorkspace) {
      setWsName(currentWorkspace.name || '')
      setWsDesc(currentWorkspace.description || '')
    }
  }, [currentWorkspace])

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentWorkspace || !wsName.trim()) return
    setErrorMsg(null)

    const success = await updateWorkspace(currentWorkspace.id, wsName.trim(), wsDesc.trim())
    if (success) {
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } else {
      setErrorMsg('Failed to update workspace details.')
    }
  }

  const handleDeleteWorkspace = async () => {
    if (!currentWorkspace) return
    if (!confirm(`Are you sure you want to PERMANENTLY delete the workspace "${currentWorkspace.name}"? This action cannot be undone.`)) {
      return
    }

    setDeleting(true)
    setErrorMsg(null)
    const success = await deleteWorkspace(currentWorkspace.id)
    if (success) {
      navigate('/dashboard')
    } else {
      setErrorMsg('Failed to delete workspace.')
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-indigo-400" />
          <span>Workspace Settings</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Configure general workspace parameters, RBAC preferences, and AI inference options for{' '}
          {currentWorkspace?.name}.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* General Workspace Metadata Section */}
      <form onSubmit={handleSaveWorkspace} className="space-y-6">
        <div className="p-6 rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] backdrop-blur-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">General Information</h2>
              <p className="text-xs text-slate-400">Update workspace name and primary description</p>
            </div>
          </div>

          <div className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Workspace Name
              </label>
              <input
                type="text"
                required
                disabled={!isOwnerOrAdmin}
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#070913] border border-[#1F293D] text-sm text-white focus:outline-none focus:border-indigo-500 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                disabled={!isOwnerOrAdmin}
                value={wsDesc}
                onChange={(e) => setWsDesc(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#070913] border border-[#1F293D] text-sm text-white focus:outline-none focus:border-indigo-500 resize-none disabled:opacity-50"
              />
            </div>
          </div>

          {isOwnerOrAdmin && (
            <div className="flex items-center justify-end gap-3 pt-2">
              {saved && <span className="text-xs text-emerald-400 font-medium">Changes saved!</span>}
              <button
                type="submit"
                className="px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
              >
                Save Details
              </button>
            </div>
          )}
        </div>
      </form>

      {/* AI Inference Provider Configuration */}
      <div className="p-6 rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] backdrop-blur-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Default LLM Provider</h2>
            <p className="text-xs text-slate-400">Select model for AI assistant inference</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {[
            { id: 'gemini', name: 'Google Gemini 1.5 Flash', tag: 'Fast & Free' },
            { id: 'groq', name: 'Groq (Llama-3 8B)', tag: 'Ultra Low Latency' },
            { id: 'openai', name: 'OpenAI (GPT-4o-mini)', tag: 'High Precision' },
          ].map((p) => (
            <div
              key={p.id}
              onClick={() => setActiveProvider(p.id)}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                activeProvider === p.id
                  ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-md'
                  : 'bg-[#070913]/60 border-[#1F293D] text-slate-400 hover:bg-[#13192B]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-xs font-bold text-slate-200">{p.name}</h3>
                {activeProvider === p.id && <Check className="w-4 h-4 text-indigo-400" />}
              </div>
              <span className="text-[10px] text-indigo-400 font-medium">{p.tag}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Vector Embedding Engine Configuration */}
      <div className="p-6 rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] backdrop-blur-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Vector Embedding Provider</h2>
            <p className="text-xs text-slate-400">Controls how notes and documents are vectorized</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#070913] border border-[#1F293D] flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-200">
              FastEmbed CPU ONNX Engine (bge-small-en-v1.5)
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Generates 384-dimensional vector embeddings locally without external API costs.
            </p>
          </div>
          <input
            type="checkbox"
            checked={fastembedActive}
            onChange={(e) => setFastembedActive(e.target.checked)}
            className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
          />
        </div>
      </div>

      {/* Danger Zone: Workspace Deletion (Owners only) */}
      {isOwner && (
        <div className="p-6 rounded-3xl bg-rose-500/5 border border-rose-500/20 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-rose-300">Danger Zone: Delete Workspace</h2>
              <p className="text-xs text-slate-400">
                Permanently delete this workspace and all associated resources
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-slate-400 max-w-md">
              Once deleted, a workspace cannot be recovered. All memberships will be revoked.
            </p>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteWorkspace}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-lg shadow-rose-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete Workspace'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
