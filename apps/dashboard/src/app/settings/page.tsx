'use client'

import { useState } from 'react'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { Sidebar } from '@/components/Sidebar'
import { Header } from '@/components/Header'
import { supabase } from '@/lib/supabase'

export default function SettingsPage() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const onChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)
    if (password.length < 8) { setMessage('Password must be at least 8 characters'); return }
    if (password !== confirm) { setMessage('Passwords do not match'); return }
    setLoading(true)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      const r = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ newPassword: password })
      })
      const body = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(body?.error || 'Failed to change password')
      setMessage('Password updated')
      setPassword(''); setConfirm('')
    } catch (e: any) {
      setMessage(e?.message || 'Failed to change password')
    } finally { setLoading(false) }
  }

  return (
    <ProtectedRoute requiredRole="viewer">
      <div className="flex h-screen">
        <div className="w-64 flex-shrink-0"><Sidebar /></div>
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header title="Settings" />
          <main className="flex-1 overflow-auto p-6">
            <div className="max-w-md">
              <h2 className="text-lg font-semibold mb-3">Change password</h2>
              <form onSubmit={onChangePassword} className="space-y-3">
                <div>
                  <label className="block text-sm mb-1">New password</label>
                  <input className="w-full border rounded px-3 py-2" type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-sm mb-1">Confirm password</label>
                  <input className="w-full border rounded px-3 py-2" type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} required />
                </div>
                {message && <p className="text-sm text-gray-700">{message}</p>}
                <button className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-60" disabled={loading}>{loading ? 'Saving…' : 'Save'}</button>
              </form>
            </div>
          </main>
        </div>
      </div>
    </ProtectedRoute>
  )
}


