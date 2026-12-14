import React, { useState } from 'react'
import { Search, Bell, Sparkles, LogOut, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useWorkspace } from '@/context/WorkspaceContext'

interface NavbarProps {
  onOpenSearch: () => void
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenSearch }) => {
  const { user, signOut } = useAuth()
  const { currentWorkspace } = useWorkspace()
  const [profileOpen, setProfileOpen] = useState(false)

  return (
    <header className="h-16 border-b border-[#1F293D] bg-[#070913]/90 backdrop-blur-md px-6 flex items-center justify-between z-20">
      {/* Search Trigger Bar */}
      <div className="flex items-center gap-4 flex-1 max-w-md">
        <button
          onClick={onOpenSearch}
          className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#0D111F] hover:bg-[#13192B] border border-[#1F293D] text-slate-400 text-xs transition-all group"
        >
          <div className="flex items-center gap-2.5">
            <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-400 transition-colors" />
            <span>Search notes, documents, or ask AI...</span>
          </div>
          <div className="flex items-center gap-1 text-[10px] font-mono bg-[#1F293D] text-slate-300 px-1.5 py-0.5 rounded">
            <span>Ctrl</span>
            <span>K</span>
          </div>
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-4">
        {/* Workspace Role Badge */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-medium">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span className="capitalize">{currentWorkspace?.member_role || 'Owner'}</span>
        </div>

        {/* Notifications */}
        <button className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#0D111F] border border-transparent hover:border-[#1F293D] transition-all relative">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
        </button>

        {/* Profile Menu */}
        <div className="relative">
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-[#0D111F] transition-all border border-transparent hover:border-[#1F293D]"
          >
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name || 'User'}
                className="w-8 h-8 rounded-lg object-cover ring-1 ring-indigo-500/30"
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white text-xs font-bold">
                {user?.email?.slice(0, 2).toUpperCase() || 'NX'}
              </div>
            )}
            <div className="text-left hidden md:block">
              <p className="text-xs font-semibold text-slate-200">{user?.full_name || 'User'}</p>
              <p className="text-[10px] text-slate-400 truncate max-w-[120px]">{user?.email}</p>
            </div>
          </button>

          {profileOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#0D111F] border border-[#1F293D] shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2 border-b border-[#1F293D] mb-1">
                  <p className="text-xs font-bold text-white">{user?.full_name || 'Nexora Member'}</p>
                  <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-300 rounded-xl hover:bg-[#13192B]">
                    <User className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Profile & Preferences</span>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-2 text-xs text-indigo-300 rounded-xl hover:bg-indigo-500/10">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    <span>AI Model: Gemini / Groq</span>
                  </div>
                  <button
                    onClick={() => {
                      setProfileOpen(false)
                      signOut()
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors text-left"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
