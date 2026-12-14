import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Sparkles,
  ArrowRight,
  Brain,
  Search,
  ShieldCheck,
  Zap,
  FolderArchive,
  BotMessageSquare,
  ChevronRight,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'

export const LandingPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, signInDemoUser } = useAuth()

  const handleLaunch = () => {
    if (user) {
      navigate('/dashboard')
    } else {
      signInDemoUser()
      navigate('/dashboard')
    }
  }

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100 flex flex-col relative overflow-hidden">
      {/* Background Decorative Glow Orbs */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-indigo-600/20 via-purple-600/10 to-transparent blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-96 h-96 bg-violet-600/10 blur-[100px] pointer-events-none" />

      {/* Top Navigation */}
      <header className="max-w-7xl mx-auto w-full px-6 h-20 flex items-center justify-between relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-violet-600 to-purple-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
            <Sparkles className="w-5 h-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-white">Nexora</span>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/login')}
            className="text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            Sign In
          </button>
          <button
            onClick={handleLaunch}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-lg shadow-indigo-500/25 transition-all"
          >
            Launch Workspace
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-12 flex flex-col items-center text-center relative z-10">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-8">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span>Production-Grade AI Second Brain & Knowledge Platform</span>
          <ChevronRight className="w-3 h-3" />
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-4xl leading-[1.1] mb-6">
          Your Knowledge, <br />
          <span className="text-gradient-purple">Supercharged with RAG</span>
        </h1>

        <p className="text-base sm:text-lg text-slate-400 max-w-2xl mb-10 leading-relaxed font-normal">
          Nexora unifies notes, PDFs, documents, and team knowledge into an AI-native second brain.
          Query with verified citations, execute hybrid vector search, and collaborate effortlessly.
        </p>

        {/* Primary CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-4 mb-16">
          <button
            onClick={handleLaunch}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold text-sm shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
          >
            <span>Enter Demo Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => navigate('/register')}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#0D111F] hover:bg-[#13192B] border border-[#1F293D] text-slate-200 font-semibold text-sm transition-all"
          >
            Create Account
          </button>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl text-left">
          <div className="p-6 rounded-2xl bg-[#0D111F]/80 border border-[#1F293D] backdrop-blur-xl">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-4 border border-indigo-500/20">
              <Brain className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-2">Ground-Truth RAG Assistant</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every answer is synthesized strictly from your uploaded workspace documents with clickable citation tags.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#0D111F]/80 border border-[#1F293D] backdrop-blur-xl">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-4 border border-purple-500/20">
              <Search className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-2">Hybrid Vector Search</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Combines PostgreSQL full-text search with pgvector cosine similarity for high-recall discovery.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#0D111F]/80 border border-[#1F293D] backdrop-blur-xl">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-4 border border-emerald-500/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-2">Multi-Tenant RBAC</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Strict isolation across personal and team workspaces with owner, admin, and member permission gates.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1F293D] py-6 px-6 text-center text-xs text-slate-500">
        Nexora AI Knowledge Management Platform • Built with FastAPI, pgvector, React, and Tailwind CSS.
      </footer>
    </div>
  )
}
