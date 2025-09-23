'use client'

import { useAuth } from '@/contexts/AuthContext'
import { LoginForm } from './LoginForm'

export function ProtectedRoute({
  children,
  requiredRole = 'viewer'
}: {
  children: React.ReactNode
  requiredRole?: 'admin' | 'agent' | 'viewer'
}) {
  const { user, orgUser, isLoading, hasPermission } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black"></div>
      </div>
    )
  }

  if (!user) {
    return <LoginForm />
  }

  // If the user is authenticated but not yet linked to an org,
  // allow access to non-admin routes so they can proceed.
  if (!orgUser && requiredRole !== 'admin') {
    return <>{children}</>
  }

  if (!hasPermission(requiredRole)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-gray-600">You do not have permission to access this page.</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}


