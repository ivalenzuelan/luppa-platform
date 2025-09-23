'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'

type OrgUserRole = 'admin' | 'agent' | 'viewer'

type OrgUser = {
  id: string
  org_id: string
  user_id: string
  role: OrgUserRole
}

type AuthContextType = {
  user: any | null
  orgUser: OrgUser | null
  isLoading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  hasPermission: (role: OrgUserRole) => boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null)
  const [orgUser, setOrgUser] = useState<OrgUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const loadOrgUser = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('org_user')
      .select('*')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle()

    if (error) {
      // If user has no org membership yet, treat as signed out for dashboard
      setOrgUser(null)
    } else {
      setOrgUser(data as OrgUser)
    }
  }, [])

  useEffect(() => {
    let mounted = true

    // Redirect any magic-link session hashes to the password setup page
    if (typeof window !== 'undefined') {
      const hash = window.location.hash || ''
      if (hash.includes('access_token=') && window.location.pathname !== '/auth/callback') {
        const dest = '/auth/callback' + (hash ? `#${hash.replace(/^#/, '')}` : '')
        window.location.replace(dest)
        return
      }
    }

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return
      setUser(session?.user ?? null)
      if (session?.user) {
        await loadOrgUser(session.user.id)
      }
      setIsLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return
      setUser(session?.user ?? null)
      if (session?.user) {
        await loadOrgUser(session.user.id)
      } else {
        setOrgUser(null)
      }
      setIsLoading(false)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [loadOrgUser])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }, [])

  const hasPermission = useCallback(
    (requiredRole: OrgUserRole) => {
      if (!orgUser) return false
      const rank: Record<OrgUserRole, number> = { admin: 3, agent: 2, viewer: 1 }
      return rank[orgUser.role] >= rank[requiredRole]
    },
    [orgUser]
  )

  const value = useMemo<AuthContextType>(
    () => ({ user, orgUser, isLoading, signIn, signOut, hasPermission }),
    [user, orgUser, isLoading, signIn, signOut, hasPermission]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}


