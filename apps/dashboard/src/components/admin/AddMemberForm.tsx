'use client'

import { useState } from 'react'
import { Plus, Mail, Shield, Eye, Users, Check, AlertCircle, UserPlus, Copy } from 'lucide-react'
import { supabase } from '@/lib/supabase'

type Member = { 
  user_id: string
  email: string
  role: 'admin' | 'agent' | 'viewer'
  active: boolean
  created_at: string
}

export function AddMemberForm({ onMemberAdded }: { onMemberAdded?: () => void }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'agent' | 'viewer'>('agent')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [tempPassword, setTempPassword] = useState<string | null>(null)
  const [copied, setCopied] = useState<'invite' | 'password' | null>(null)

  const copyToClipboard = async (text: string, type: 'invite' | 'password') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(type)
      setMessage({ type: 'success', text: `${type === 'invite' ? 'Invite link' : 'Password'} copied to clipboard` })
      setTimeout(() => setCopied(null), 2000)
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to copy to clipboard' })
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault() // Added missing form event parameter
    setLoading(true)
    setMessage(null)
    
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData.session?.access_token
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`

      const res = await fetch('/api/admin/add-member', {
        method: 'POST',
        headers,
        body: JSON.stringify({ email, role })
      })

      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'Failed to add member')

      const link = body?.inviteLink || null
      setInviteUrl(link)
      setTempPassword(body?.tempPassword || null)

      if (link) {
        try { 
          await copyToClipboard(link, 'invite')
        } catch {}
        setMessage({ type: 'success', text: 'Member added. Invite link copied to clipboard.' })
      } else {
        setMessage({ type: 'success', text: 'Member added successfully.' })
      }

      setEmail('')
      setRole('agent')
      
      if (onMemberAdded) onMemberAdded()
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Error adding member' })
    } finally {
      setLoading(false)
    }
  }

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return <Shield className="w-4 h-4 text-red-500" />
      case 'agent': return <Users className="w-4 h-4 text-blue-500" />
      case 'viewer': return <Eye className="w-4 h-4 text-gray-500" />
      default: return <Users className="w-4 h-4" />
    }
  }

  const getRoleDescription = (role: string) => {
    switch (role) {
      case 'admin': return 'Full access to all features and settings'
      case 'agent': return 'Can manage tickets and interact with customers'
      case 'viewer': return 'Read-only access to view tickets and reports'
      default: return ''
    }
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-lg border border-gray-200 shadow-sm"> {/* Added form element */}
      <div className="px-6 py-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 rounded-lg">
            <UserPlus className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Add Team Member</h2>
            <p className="text-sm text-gray-600">Invite a new member to join your organization</p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2"> {/* Added htmlFor */}
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                id="email" // Added id
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="colleague@company.com"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Role & Permissions
            </label>
            <div className="grid grid-cols-1 gap-3">
              {(['admin', 'agent', 'viewer'] as const).map((roleOption) => (
                <label
                  key={roleOption}
                  htmlFor={`role-${roleOption}`} // Added htmlFor
                  className={`relative flex items-start p-4 border rounded-lg cursor-pointer transition-all duration-200 ${
                    role === roleOption
                      ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-500 ring-opacity-20'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <input
                    id={`role-${roleOption}`} // Added id
                    type="radio"
                    name="role"
                    value={roleOption}
                    checked={role === roleOption}
                    onChange={e => setRole(e.target.value as 'admin' | 'agent' | 'viewer')} // Fixed type assertion
                    className="sr-only"
                  />
                  <div className="flex items-start gap-3 w-full">
                    {getRoleIcon(roleOption)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900 capitalize">
                          {roleOption}
                        </span>
                        {role === roleOption && (
                          <Check className="w-4 h-4 text-blue-600" />
                        )}
                      </div>
                      <p className="text-xs text-gray-600 mt-1">
                        {getRoleDescription(roleOption)}
                      </p>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {message && (
          <div className={`flex items-start gap-3 p-4 rounded-lg ${
            message.type === 'success' 
              ? 'bg-green-50 border border-green-200' 
              : 'bg-red-50 border border-red-200'
          }`}>
            <div className={`mt-0.5 ${
              message.type === 'success' ? 'text-green-600' : 'text-red-600'
            }`}>
              {message.type === 'success' ? (
                <Check className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
            </div>
            <p className={`text-sm ${
              message.type === 'success' ? 'text-green-800' : 'text-red-800'
            }`}>
              {message.text}
            </p>
          </div>
        )}

        {tempPassword && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="w-4 h-4 text-amber-600" />
              <p className="text-sm font-medium text-amber-800">Temporary Password</p>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white border border-amber-200 rounded-md">
              <code className="text-sm font-mono flex-1 text-gray-900">{tempPassword}</code>
              <button
                type="button" // Added type="button"
                onClick={() => copyToClipboard(tempPassword, 'password')}
                className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded transition-all duration-200 ${
                  copied === 'password'
                    ? 'bg-green-100 text-green-700 border border-green-300'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300'
                }`}
              >
                {copied === 'password' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied === 'password' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        {inviteUrl && (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Mail className="w-4 h-4 text-blue-600" />
              <p className="text-sm font-medium text-blue-800">Invitation Link</p>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white border border-blue-200 rounded-md">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-600 truncate">{inviteUrl}</p>
              </div>
              <button
                type="button" // Added type="button"
                onClick={() => copyToClipboard(inviteUrl, 'invite')}
                className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded transition-all duration-200 ${
                  copied === 'invite'
                    ? 'bg-green-100 text-green-700 border border-green-300'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300'
                }`}
              >
                {copied === 'invite' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied === 'invite' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-4 border-t border-gray-100">
          <button
            type="submit" // Added type="submit"
            disabled={loading || !email}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg font-medium transition-all duration-200 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Sending Invitation...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Send Invitation
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  )
}