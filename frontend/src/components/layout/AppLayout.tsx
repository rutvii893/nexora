import React, { useState } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Navbar } from './Navbar'
import { GlobalSearchModal } from '../search/GlobalSearchModal'
import { useAuth } from '@/context/AuthContext'

export const AppLayout: React.FC = () => {
  const { user, loading } = useAuth()
  const [isSearchOpen, setIsSearchOpen] = useState(false)

  if (loading) {
    return (
      <div className="h-screen w-screen bg-[#070913] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-400 font-medium">Initializing Nexora...</p>
        </div>
      </div>
    )
  }

  // Redirect unauthenticated users to landing/login
  if (!user) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#070913] text-slate-100">
      {/* Sidebar Navigation */}
      <Sidebar onOpenSearch={() => setIsSearchOpen(true)} />

      {/* Main Workspace Body */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar onOpenSearch={() => setIsSearchOpen(true)} />

        <main className="flex-1 overflow-y-auto bg-gradient-to-b from-[#070913] via-[#090D1A] to-[#070913] p-6 lg:p-8">
          <div className="max-w-7xl mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Global Search Dialog */}
      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </div>
  )
}
