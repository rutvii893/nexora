import React from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  FolderArchive,
  BotMessageSquare,
  Network,
  GraduationCap,
  Users,
  Settings,
  Sparkles,
  Zap,
} from 'lucide-react'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'
import { useWorkspace } from '@/context/WorkspaceContext'

interface SidebarProps {
  onOpenSearch: () => void
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenSearch }) => {
  const { currentWorkspace } = useWorkspace()

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'AI Assistant', path: '/assistant', icon: BotMessageSquare, badge: 'RAG' },
    { name: 'Notes & Library', path: '/notes', icon: FileText },
    { name: 'Documents', path: '/documents', icon: FolderArchive },
    { name: 'Knowledge Graph', path: '/graph', icon: Network },
    { name: 'Study Mode', path: '/study', icon: GraduationCap },
    { name: 'Team & Members', path: '/team', icon: Users },
    { name: 'Settings', path: '/settings', icon: Settings },
  ]

  return (
    <aside className="w-64 h-screen bg-[#070913] border-r border-[#1F293D] flex flex-col shrink-0 select-none">
      {/* Brand Header */}
      <div className="p-4 border-b border-[#1F293D]">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-violet-600 to-purple-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white flex items-center gap-1.5">
              Nexora
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 font-semibold border border-indigo-500/20">
                PRO
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">AI Knowledge Workspace</p>
          </div>
        </div>

        {/* Workspace Switcher */}
        <WorkspaceSwitcher />
      </div>

      {/* Navigation Links */}
      <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Navigation
        </div>
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                  isActive
                    ? 'bg-gradient-to-r from-indigo-600/20 to-purple-600/10 text-white border border-indigo-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#0D111F]'
                }`
              }
            >
              <div className="flex items-center gap-3">
                <Icon className="w-4 h-4 text-slate-400 group-hover:text-indigo-400 transition-colors" />
                <span>{item.name}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-semibold border border-indigo-500/30">
                  {item.badge}
                </span>
              )}
            </NavLink>
          )
        })}
      </div>

      {/* Vector Indexing Health Banner */}
      <div className="p-3 m-3 rounded-2xl bg-gradient-to-br from-indigo-950/40 via-[#0D111F] to-[#13192B] border border-indigo-900/40">
        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300 mb-1">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>pgvector Engine Active</span>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed mb-2">
          {currentWorkspace?.document_count || 0} docs & {currentWorkspace?.note_count || 0} notes indexed for RAG.
        </p>
        <button
          onClick={onOpenSearch}
          className="w-full py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 text-xs font-medium border border-indigo-500/30 transition-all flex items-center justify-center gap-1.5"
        >
          <span>Search Workspace</span>
          <kbd className="text-[10px] bg-black/40 px-1 py-0.5 rounded text-slate-300">⌘K</kbd>
        </button>
      </div>
    </aside>
  )
}
