import React, { createContext, useContext, useState, useEffect } from 'react'
import { api } from '@/lib/api-client'
import { useAuth } from './AuthContext'
import type { Workspace } from '@/types'

interface WorkspaceContextType {
  workspaces: Workspace[]
  currentWorkspace: Workspace | null
  loading: boolean
  error: string | null
  setCurrentWorkspace: (ws: Workspace) => void
  createWorkspace: (name: string, description?: string) => Promise<Workspace | null>
  updateWorkspace: (workspaceId: string, name: string, description?: string) => Promise<boolean>
  deleteWorkspace: (workspaceId: string) => Promise<boolean>
  refreshWorkspaces: () => Promise<void>
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined)

const DEFAULT_WORKSPACE: Workspace = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Personal Brain',
  slug: 'personal-brain',
  description: 'Your private AI knowledge workspace & second brain',
  owner_id: '00000000-0000-0000-0000-000000000001',
  is_personal: true,
  member_role: 'owner',
  member_count: 1,
  document_count: 0,
  note_count: 0,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const [workspaces, setWorkspaces] = useState<Workspace[]>([DEFAULT_WORKSPACE])
  const [currentWorkspace, setCurrentWorkspaceState] = useState<Workspace | null>(DEFAULT_WORKSPACE)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const setCurrentWorkspace = (ws: Workspace) => {
    setCurrentWorkspaceState(ws)
    localStorage.setItem('nexora_active_workspace_id', ws.id)
  }

  const fetchWorkspaces = async () => {
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const res = await api.get<Workspace[]>('/workspaces')
      if (res.success && res.data && res.data.length > 0) {
        setWorkspaces(res.data)
        const savedId = localStorage.getItem('nexora_active_workspace_id')
        const matched = res.data.find((w) => w.id === savedId)
        if (matched) {
          setCurrentWorkspaceState(matched)
        } else {
          setCurrentWorkspaceState(res.data[0])
          localStorage.setItem('nexora_active_workspace_id', res.data[0].id)
        }
      } else {
        setWorkspaces([DEFAULT_WORKSPACE])
        setCurrentWorkspaceState(DEFAULT_WORKSPACE)
      }
    } catch (e: any) {
      console.warn('Could not fetch workspaces from API, using default:', e)
      setWorkspaces([DEFAULT_WORKSPACE])
      setCurrentWorkspaceState(DEFAULT_WORKSPACE)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) {
      fetchWorkspaces()
    } else {
      setWorkspaces([DEFAULT_WORKSPACE])
      setCurrentWorkspaceState(DEFAULT_WORKSPACE)
    }
  }, [user])

  const createWorkspace = async (name: string, description?: string): Promise<Workspace | null> => {
    setError(null)
    console.log('[Workspace Create] request started:', { name, description })
    try {
      const res = await api.post<Workspace>('/workspaces', { name, description })
      console.log('[Workspace Create] API response:', res)
      if (res.success && res.data) {
        setWorkspaces((prev) => {
          const filtered = prev.filter((w) => w.id !== DEFAULT_WORKSPACE.id)
          return [...filtered, res.data!]
        })
        setCurrentWorkspace(res.data)
        console.log('[Workspace Create] state updated, set active workspace:', res.data.id)
        return res.data
      } else {
        const msg = res.error?.message || 'Failed to create workspace'
        setError(msg)
        console.error('[Workspace Create] Failed:', msg)
        return null
      }
    } catch (err: any) {
      const msg = err.message || 'Error creating workspace'
      setError(msg)
      console.error('[Workspace Create] Exception:', msg)
      return null
    }
  }

  const updateWorkspace = async (workspaceId: string, name: string, description?: string): Promise<boolean> => {
    setError(null)
    try {
      const res = await api.put<Workspace>(`/workspaces/${workspaceId}`, { name, description })
      if (res.success && res.data) {
        setWorkspaces((prev) => prev.map((w) => (w.id === workspaceId ? { ...w, ...res.data! } : w)))
        if (currentWorkspace?.id === workspaceId) {
          setCurrentWorkspaceState((prev) => (prev ? { ...prev, ...res.data! } : null))
        }
        return true
      } else {
        setError(res.error?.message || 'Failed to update workspace')
        return false
      }
    } catch (err: any) {
      setError(err.message || 'Error updating workspace')
      return false
    }
  }

  const deleteWorkspace = async (workspaceId: string): Promise<boolean> => {
    setError(null)
    try {
      const res = await api.delete<{ deleted: boolean }>(`/workspaces/${workspaceId}`)
      if (res.success) {
        const remaining = workspaces.filter((w) => w.id !== workspaceId)
        setWorkspaces(remaining.length > 0 ? remaining : [DEFAULT_WORKSPACE])
        const nextWs = remaining.length > 0 ? remaining[0] : DEFAULT_WORKSPACE
        setCurrentWorkspace(nextWs)
        return true
      } else {
        setError(res.error?.message || 'Failed to delete workspace')
        return false
      }
    } catch (err: any) {
      setError(err.message || 'Error deleting workspace')
      return false
    }
  }

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        currentWorkspace,
        loading,
        error,
        setCurrentWorkspace,
        createWorkspace,
        updateWorkspace,
        deleteWorkspace,
        refreshWorkspaces: fetchWorkspaces,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  )
}

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext)
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider')
  }
  return context
}
