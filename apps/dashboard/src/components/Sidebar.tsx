'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '../lib/utils'
import { useAuth } from '@/contexts/AuthContext'

const baseNavigation = [
  { name: 'Dashboard', href: '/', icon: '📊' },
  { name: 'Found Items', href: '/items', icon: '📦' },
  { name: 'Lost Reports', href: '/reports', icon: '🔍' },
  { name: 'Claims', href: '/claims', icon: '✅' },
  { name: 'Storage', href: '/storage', icon: '🏢' },
]

export function Sidebar() {
  const pathname = usePathname()
  const { user, orgUser } = useAuth()
  // orgUser may not have an email property, so only use user.email
  const email = (user?.email as string | undefined)
  const role = (orgUser && 'role' in orgUser) ? (orgUser.role as string | undefined) : undefined

  const navigation = React.useMemo(() => {
    const items = [...baseNavigation]
    if (role === 'admin') {
      items.push({ name: 'Admin', href: '/admin', icon: '🛠️' } as any)
    }
    return items
  }, [role])

  return (
    <div className="flex h-full flex-col bg-white shadow-lg">
      <div className="flex h-16 items-center justify-center border-b px-4">
        <h1 className="text-xl font-bold text-gray-900">Luppa</h1>
      </div>
      
      <nav className="flex-1 space-y-2 px-4 py-4">
        {navigation.map((item) => {
          const isActive = pathname === item.href
          
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "group flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-700 hover:bg-gray-100"
              )}
            >
              <span className="mr-3 text-lg">{item.icon}</span>
              {item.name}
            </Link>
          )
        })}
      </nav>
      
      <div className="border-t p-4">
        <div className="flex items-center space-x-3">
          <div className="h-8 w-8 rounded-full bg-gray-300 flex items-center justify-center">
            <span className="text-sm font-medium">👤</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900">{role ? role.toUpperCase() : 'User'}</p>
            <p className="text-xs text-gray-500 truncate">{email || '—'}</p>
          </div>
        </div>
      </div>
    </div>
  )
}