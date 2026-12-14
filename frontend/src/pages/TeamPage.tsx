import React, { useState, useEffect } from 'react'
import { Users, UserPlus, Shield, Mail, Check, X, Trash2, AlertCircle } from 'lucide-react'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api-client'
import type { WorkspaceMember } from '@/types'

export const TeamPage: React.FC = () => {
  const { currentWorkspace } = useWorkspace()
  const { user } = useAuth()
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [isInviteOpen, setIsInviteOpen] = useState<boolean>(false)
  const [inviteEmail, setInviteEmail] = useState<string>('')
  const [inviteRole, setInviteRole] = useState<'admin' | 'member'>('member')
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const callerRole = currentWorkspace?.member_role || 'member'
  const isOwnerOrAdmin = callerRole === 'owner' || callerRole === 'admin'

  const fetchMembers = async () => {
    if (!currentWorkspace) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await api.get<WorkspaceMember[]>(`/workspaces/${currentWorkspace.id}/members`)
      if (res.success && res.data) {
        setMembers(res.data)
      } else {
        setMembers([
          {
            id: 'm-1',
            workspace_id: currentWorkspace.id,
            user_id: user?.id || '00000000-0000-0000-0000-000000000001',
            role: currentWorkspace.member_role || 'owner',
            email: user?.email || 'alex.rivas@nexora.ai',
            full_name: user?.full_name || 'Alex Rivas',
            joined_at: new Date().toISOString(),
          },
        ])
      }
    } catch (e) {
      console.warn('Fetch members error:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMembers()
  }, [currentWorkspace, user])

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteEmail.trim() || !currentWorkspace) return
    setSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    try {
      const res = await api.post<WorkspaceMember>(`/workspaces/${currentWorkspace.id}/members`, {
        email: inviteEmail.trim(),
        role: inviteRole,
      })

      if (res.success && res.data) {
        setMembers((prev) => [...prev, res.data!])
        setSuccessMsg(`Member ${inviteEmail} added successfully.`)
        setTimeout(() => {
          setSuccessMsg(null)
          setIsInviteOpen(false)
          setInviteEmail('')
        }, 1200)
      } else {
        setErrorMsg(res.error?.message || 'Failed to add member to workspace.')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error adding member')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRoleChange = async (memberId: string, newRole: 'admin' | 'member') => {
    if (!currentWorkspace) return
    setErrorMsg(null)
    try {
      const res = await api.put<WorkspaceMember>(
        `/workspaces/${currentWorkspace.id}/members/${memberId}`,
        { role: newRole }
      )
      if (res.success && res.data) {
        setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role: newRole } : m)))
      } else {
        setErrorMsg(res.error?.message || 'Failed to update member role.')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error updating member role')
    }
  }

  const handleRemoveMember = async (memberId: string, memberEmail?: string) => {
    if (!currentWorkspace) return
    if (!confirm(`Are you sure you want to remove ${memberEmail || 'this member'} from the workspace?`)) return
    setErrorMsg(null)

    try {
      const res = await api.delete<{ removed: boolean }>(
        `/workspaces/${currentWorkspace.id}/members/${memberId}`
      )
      if (res.success) {
        setMembers((prev) => prev.filter((m) => m.id !== memberId))
      } else {
        setErrorMsg(res.error?.message || 'Failed to remove member.')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error removing member')
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-400" />
            <span>Team & Workspace Members</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage members, roles, and access permissions for {currentWorkspace?.name}.
          </p>
        </div>

        {isOwnerOrAdmin && (
          <button
            onClick={() => {
              setErrorMsg(null)
              setSuccessMsg(null)
              setIsInviteOpen(true)
            }}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all self-start sm:self-auto cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Member</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Member Directory Card */}
      <div className="rounded-3xl bg-[#0D111F]/80 border border-[#1F293D] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1F293D] flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Active Members ({members.length})</h2>
          <span className="text-xs text-slate-400 capitalize">Your Role: {callerRole}</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-xs">Loading members...</div>
        ) : (
          <div className="divide-y divide-[#1F293D]">
            {members.map((member) => {
              const isOwner = member.role === 'owner'
              const isSelf = member.user_id === user?.id
              const canModifyRole =
                !isOwner &&
                ((callerRole === 'owner') || (callerRole === 'admin' && member.role === 'member'))
              const canRemove =
                !isOwner &&
                (isSelf || callerRole === 'owner' || (callerRole === 'admin' && member.role === 'member'))

              return (
                <div
                  key={member.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#070913]/60 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white text-sm font-bold shrink-0">
                      {member.full_name?.slice(0, 2).toUpperCase() || member.email?.slice(0, 2).toUpperCase() || 'NX'}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-100 truncate flex items-center gap-2">
                        <span>{member.full_name || member.email?.split('@')[0] || 'Team Member'}</span>
                        {isSelf && (
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-semibold border border-indigo-500/30">
                            You
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-400 truncate">{member.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-auto">
                    {/* Role selector or badge */}
                    {canModifyRole ? (
                      <select
                        value={member.role}
                        onChange={(e) => handleRoleChange(member.id, e.target.value as any)}
                        className="px-3 py-1.5 rounded-xl bg-[#070913] border border-[#1F293D] text-xs text-white focus:outline-none focus:border-indigo-500"
                      >
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                    ) : (
                      <span
                        className={`text-xs font-semibold px-3 py-1 rounded-full uppercase flex items-center gap-1.5 ${
                          member.role === 'owner'
                            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                            : member.role === 'admin'
                            ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                            : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                        }`}
                      >
                        <Shield className="w-3 h-3" />
                        <span>{member.role}</span>
                      </span>
                    )}

                    {/* Remove button */}
                    {canRemove && (
                      <button
                        onClick={() => handleRemoveMember(member.id, member.email)}
                        title={isSelf ? 'Leave workspace' : 'Remove member'}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Add Member Modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#0D111F] border border-[#1F293D] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">Add Workspace Member</h3>
              <button onClick={() => setIsInviteOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {successMsg ? (
              <div className="p-6 text-center text-emerald-400">
                <Check className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm font-semibold">{successMsg}</p>
              </div>
            ) : (
              <form onSubmit={handleAddMember} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    User Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="user@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070913] border border-[#1F293D] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Role Assignment
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070913] border border-[#1F293D] text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="member">Member (Can access workspace resources)</option>
                    <option value="admin">Admin (Can manage workspace & members)</option>
                  </select>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsInviteOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 disabled:opacity-50"
                  >
                    {submitting ? 'Adding...' : 'Add Member'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
