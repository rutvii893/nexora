import React, { useState, useEffect, useRef } from 'react'
import {
  FolderArchive,
  UploadCloud,
  File,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Database,
  Search,
  Download,
  ExternalLink,
  FileText,
  X,
  Loader2,
} from 'lucide-react'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api-client'
import { formatBytes, formatDate } from '@/lib/utils'
import type { DocumentItem } from '@/types'

export const DocumentsPage: React.FC = () => {
  const { currentWorkspace } = useWorkspace()
  const { user } = useAuth()
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFilter, setSelectedFilter] = useState<string>('all')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const canDeleteDocument = (doc: DocumentItem): boolean => {
    if (!currentWorkspace || !user) return false
    const role = currentWorkspace.member_role || 'member'

    // Owner and Admin can delete any workspace document
    if (role === 'owner' || role === 'admin') return true

    // Member can only delete documents they uploaded
    return doc.uploaded_by === user.id
  }

  const fetchDocuments = async () => {
    if (!currentWorkspace) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await api.get<DocumentItem[]>(`/workspaces/${currentWorkspace.id}/documents`)
      if (res.success && res.data) {
        setDocuments(res.data)
      } else {
        setDocuments([])
        if (res.error?.message) {
          setErrorMsg(res.error.message)
        }
      }
    } catch (e: any) {
      console.warn('Failed to fetch documents:', e)
      setErrorMsg('Unable to load workspace documents. Please check backend connection.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setDocuments([])
    fetchDocuments()
  }, [currentWorkspace?.id])

  // Poll for document processing completion every 3s if any document is processing
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'processing')
    if (!hasProcessing || !currentWorkspace) return

    const interval = setInterval(async () => {
      try {
        const res = await api.get<DocumentItem[]>(`/workspaces/${currentWorkspace.id}/documents`)
        if (res.success && res.data) {
          setDocuments(res.data)
        }
      } catch (e) {
        console.warn('Document status polling error:', e)
      }
    }, 3000)

    return () => clearInterval(interval)
  }, [documents, currentWorkspace?.id])

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !currentWorkspace) return
    const file = files[0]
    setUploading(true)
    setErrorMsg(null)

    // Allowed client check
    const allowed = ['.pdf', '.docx', '.txt', '.md']
    const ext = `.${file.name.split('.').pop()?.toLowerCase()}`
    if (!allowed.includes(ext)) {
      setErrorMsg(`Unsupported file type "${ext}". Allowed types: PDF, DOCX, TXT, MD`)
      setUploading(false)
      return
    }

    try {
      const res = await api.uploadFile<DocumentItem>(
        `/workspaces/${currentWorkspace.id}/documents/upload`,
        file,
        file.name
      )
      if (res.success && res.data) {
        const uploadedDoc = res.data
        setDocuments((prev) => [uploadedDoc, ...prev])
      } else {
        setErrorMsg(res.error?.message || 'File upload failed.')
      }
    } catch (e: any) {
      console.error('File upload failed:', e)
      setErrorMsg('File upload failed due to network error.')
    } finally {
      setUploading(false)
    }
  }

  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null)

  const handleDownload = async (doc: DocumentItem) => {
    if (!currentWorkspace) return
    setDownloadingDocId(doc.id)
    setErrorMsg(null)

    try {
      const res = await api.get<{ download_url: string }>(
        `/workspaces/${currentWorkspace.id}/documents/${doc.id}/download`
      )

      if (!res.success || !res.data?.download_url) {
        setErrorMsg(res.error?.message || 'Could not generate download link.')
        setDownloadingDocId(null)
        return
      }

      const signedUrl = res.data.download_url

      // Fetch the signed URL as a Blob to force file download in browser
      const fileRes = await fetch(signedUrl)
      if (!fileRes.ok) {
        setErrorMsg(`Failed to retrieve file contents (HTTP ${fileRes.status}).`)
        setDownloadingDocId(null)
        return
      }

      const blob = await fileRes.blob()
      const blobUrl = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = blobUrl
      link.download = doc.file_name || doc.title || 'download'
      document.body.appendChild(link)
      link.click()

      // Cleanup
      document.body.removeChild(link)
      URL.revokeObjectURL(blobUrl)
    } catch (e: any) {
      console.error('File download failed:', e)
      setErrorMsg(e.message || 'An error occurred while downloading the document.')
    } finally {
      setDownloadingDocId(null)
    }
  }

  const confirmDelete = async () => {
    if (!currentWorkspace || !deleteTarget) return
    setDeleting(true)
    setErrorMsg(null)

    try {
      const res = await api.delete(`/workspaces/${currentWorkspace.id}/documents/${deleteTarget.id}`)
      if (res.success) {
        setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id))
        setDeleteTarget(null)
      } else {
        setErrorMsg(res.error?.message || 'Failed to delete document.')
      }
    } catch (e) {
      setErrorMsg('Failed to delete document due to network error.')
    } finally {
      setDeleting(false)
    }
  }

  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.file_name.toLowerCase().includes(searchQuery.toLowerCase())

    if (!matchesSearch) return false
    if (selectedFilter === 'all') return true
    if (selectedFilter === 'pdf') return doc.file_name.toLowerCase().endsWith('.pdf')
    if (selectedFilter === 'docx') return doc.file_name.toLowerCase().endsWith('.docx')
    if (selectedFilter === 'txt') return doc.file_name.toLowerCase().endsWith('.txt')
    if (selectedFilter === 'md') return doc.file_name.toLowerCase().endsWith('.md')
    return true
  })

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <FolderArchive className="w-6 h-6 text-purple-400" />
            <span>Knowledge Library</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Store and organize the knowledge that powers your workspace.
          </p>
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all self-start sm:self-auto disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <UploadCloud className="w-4 h-4" />
          )}
          <span>{uploading ? 'Uploading Document...' : 'Upload Document'}</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files)}
        />
      </div>

      {/* Global Error Banner */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragActive(false)
          handleFileUpload(e.dataTransfer.files)
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`p-8 rounded-3xl border-2 border-dashed transition-all cursor-pointer text-center ${
          dragActive
            ? 'border-purple-500 bg-purple-500/10 scale-[1.01]'
            : 'border-[#1F293D] hover:border-purple-500/40 bg-[#0D111F]/60'
        }`}
      >
        <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-400 flex items-center justify-center mx-auto mb-3 border border-purple-500/20">
          <UploadCloud className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-slate-200">
          Click to upload or drag & drop documents here
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Supports PDF, DOCX, Markdown, and Plain Text (up to 10 MB per file)
        </p>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search documents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0D111F] border border-[#1F293D] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {['all', 'pdf', 'docx', 'txt', 'md'].map((type) => (
            <button
              key={type}
              onClick={() => setSelectedFilter(type)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium uppercase transition-colors shrink-0 ${
                selectedFilter === type
                  ? 'bg-purple-600 text-white font-semibold'
                  : 'bg-[#0D111F] text-slate-400 hover:text-white border border-[#1F293D]'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Documents Table / Card List */}
      <div className="rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1F293D] flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <span>Workspace Knowledge Vault</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 font-normal">
              {filteredDocuments.length} files
            </span>
          </h2>
          <button
            onClick={fetchDocuments}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#13192B] transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="divide-y divide-[#1F293D]">
          {loading ? (
            <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
              <p className="text-xs">Loading documents...</p>
            </div>
          ) : (
            filteredDocuments.map((doc) => (
              <div
                key={doc.id}
                className="p-5 flex items-center justify-between gap-4 hover:bg-[#070913]/60 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="p-3 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-100 truncate">{doc.title}</h3>
                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                      <span>{formatBytes(doc.file_size_bytes)}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Database className="w-3.5 h-3.5 text-indigo-400" />
                        {doc.chunk_count} vector chunks
                      </span>
                      <span>•</span>
                      <span>{formatDate(doc.created_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full uppercase ${
                      doc.status === 'indexed'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : doc.status === 'processing'
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}
                  >
                    {doc.status === 'indexed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : doc.status === 'processing' ? (
                      <Clock className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    <span>{doc.status}</span>
                  </span>

                  <button
                    onClick={() => handleDownload(doc)}
                    disabled={downloadingDocId === doc.id}
                    title="Download Document"
                    className="p-2 rounded-xl text-slate-400 hover:text-purple-400 hover:bg-purple-500/10 transition-colors disabled:opacity-50"
                  >
                    {downloadingDocId === doc.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                  </button>

                  {canDeleteDocument(doc) && (
                    <button
                      onClick={() => setDeleteTarget(doc)}
                      title="Delete Document"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}

          {!loading && filteredDocuments.length === 0 && (
            <div className="p-12 text-center text-slate-500">
              <FolderArchive className="w-10 h-10 mx-auto mb-2 text-slate-600" />
              <p className="text-sm font-semibold text-slate-300">
                {searchQuery || selectedFilter !== 'all'
                  ? 'No documents found matching filters'
                  : 'No documents in this workspace'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Upload your research papers, notes, or PDFs above to build your workspace knowledge library.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0D111F] border border-[#1F293D] rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-rose-400" />
                <span>Delete Document</span>
              </h3>
              <button
                onClick={() => setDeleteTarget(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <strong className="text-white">{deleteTarget.title}</strong>? This will remove its text content and vector embeddings from the workspace.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white border border-[#1F293D] hover:bg-[#13192B] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 transition-colors flex items-center gap-2"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deleting ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
