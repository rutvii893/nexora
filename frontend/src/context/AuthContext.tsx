import React, { createContext, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { api } from '@/lib/api-client'
import type { User, ApiResponse } from '@/types'

export interface AuthContextType {
  user: User | null
  session: Session | null
  loading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<{ error?: string }>
  register: (email: string, password: string, fullName: string) => Promise<{ error?: string; needsEmailConfirmation?: boolean }>
  logout: () => Promise<void>
  signOut: () => Promise<void>
  signInDemoUser: () => void
  checkAuthMe: () => Promise<ApiResponse<User>>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null)
const isDemoModeEnabled = import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true'

  const [user, setUser] = useState<User | null>(() => {
    if (!isDemoModeEnabled) {
      localStorage.removeItem('nexora_demo_user')
      return null
    }
    const savedDemo = localStorage.getItem('nexora_demo_user')
    return savedDemo ? JSON.parse(savedDemo) : null
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 1. Initial Session Retrieval
    const getInitialSession = async () => {
      try {
        const { data: { session: activeSession } } = await supabase.auth.getSession()
        setSession(activeSession)
        if (activeSession?.user) {
          setUser({
            id: activeSession.user.id,
            email: activeSession.user.email || '',
            full_name: activeSession.user.user_metadata?.full_name || activeSession.user.email?.split('@')[0],
            avatar_url: activeSession.user.user_metadata?.avatar_url,
          })
        }
      } catch (err) {
        console.warn('Initial session lookup:', err)
      } finally {
        setLoading(false)
      }
    }

    getInitialSession()

    // 2. Listen to Client-Side Session State Changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      if (newSession?.user) {
        setUser({
          id: newSession.user.id,
          email: newSession.user.email || '',
          full_name: newSession.user.user_metadata?.full_name || newSession.user.email?.split('@')[0],
          avatar_url: newSession.user.user_metadata?.avatar_url,
        })
      } else if (!(isDemoModeEnabled && localStorage.getItem('nexora_demo_user'))) {
        setUser(null)
      }
      setLoading(false)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const login = async (email: string, password: string): Promise<{ error?: string }> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) return { error: error.message }
      if (data.session?.user) {
        setSession(data.session)
        setUser({
          id: data.session.user.id,
          email: data.session.user.email || '',
          full_name: data.session.user.user_metadata?.full_name || data.session.user.email?.split('@')[0],
          avatar_url: data.session.user.user_metadata?.avatar_url,
        })
      }
      return {}
    } catch (err: any) {
      return { error: err.message || 'Login failed' }
    }
  }

  const register = async (
    email: string,
    password: string,
    fullName: string
  ): Promise<{ error?: string; needsEmailConfirmation?: boolean }> => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      })

      if (error) return { error: error.message }

      // If Supabase has email confirmation enabled, data.session will be null initially
      if (!data.session && data.user) {
        return { needsEmailConfirmation: true }
      }

      if (data.session?.user) {
        setSession(data.session)
        setUser({
          id: data.session.user.id,
          email: data.session.user.email || '',
          full_name: fullName,
        })
      }

      return {}
    } catch (err: any) {
      return { error: err.message || 'Registration failed' }
    }
  }

  const logout = async () => {
    localStorage.removeItem('nexora_demo_user')
    await supabase.auth.signOut()
    setSession(null)
    setUser(null)
  }

  const signInDemoUser = () => {
    if (!isDemoModeEnabled) {
      console.warn('Demo authentication is disabled.')
      return
    }
    const demoUser: User = {
      id: '00000000-0000-0000-0000-000000000001',
      email: 'alex.rivas@nexora.ai',
      full_name: 'Alex Rivas',
      avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      role: 'owner',
    }
    localStorage.setItem('nexora_demo_user', JSON.stringify(demoUser))
    setUser(demoUser)
  }

  const checkAuthMe = async (): Promise<ApiResponse<User>> => {
    return await api.get<User>('/auth/me')
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        signOut: logout,
        signInDemoUser,
        checkAuthMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
