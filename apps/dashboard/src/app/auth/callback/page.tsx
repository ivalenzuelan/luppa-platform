'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function AuthCallbackPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    async function establishSessionFromHash() {
      const hash = typeof window !== 'undefined' ? window.location.hash : ''
      const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
      const access_token = params.get('access_token')
      const refresh_token = params.get('refresh_token')
      if (access_token && refresh_token) {
        try {
          await supabase.auth.setSession({ access_token, refresh_token })
        } catch {}
      }
    }

    // 1) Try to establish session from URL hash (invite/recovery)
    establishSessionFromHash()
      .finally(async () => {
        if (!mounted) return
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          // Also listen for auth state changes as a fallback
          const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
            if (!mounted) return
            if (s) {
              setLoading(false)
            }
          })
          // Give it a short window
          setTimeout(() => {
            if (mounted) setLoading(false)
            sub.subscription.unsubscribe()
          }, 1500)
        } else {
          setLoading(false)
        }
      })
    return () => { mounted = false }
  }, [])

  const onSetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match')
      return
    }
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      setError('No active session. Open the invite link again (use the latest invite).')
      return
    }
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError(error.message)
      return
    }
    router.replace('/')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <form onSubmit={onSetPassword} className="w-full max-w-sm bg-white p-6 rounded shadow">
        <h1 className="text-xl font-semibold mb-4">Set your password</h1>
        <label className="block text-sm mb-1">New password</label>
        <input
          type="password"
          className="w-full border rounded px-3 py-2 mb-3"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
        />
        <label className="block text-sm mb-1">Confirm password</label>
        <input
          type="password"
          className="w-full border rounded px-3 py-2 mb-3"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
          required
        />
        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
        <button className="w-full bg-black text-white py-2 rounded">Save and continue</button>
      </form>
    </div>
  )
}


