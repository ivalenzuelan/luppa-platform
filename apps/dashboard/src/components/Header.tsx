'use client'

import React, { useState, useRef, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { 
  User, 
  LogOut, 
  Settings, 
  ChevronDown,
  Sun,
  Moon,
  Laptop,
  Shield,
  HelpCircle
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'

// Define the OrgUser type if not already defined in your context
interface OrgUser {
  id: string
  email?: string
  name?: string
  role?: string
}

interface HeaderProps {
  title: string
  subtitle?: string
  action?: React.ReactNode
  breadcrumbs?: Array<{ label: string; href?: string }>
}

export function Header({ 
  title, 
  subtitle, 
  action, 
  breadcrumbs
}: HeaderProps) {
  const { user, orgUser, signOut } = useAuth()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system')

  const userMenuRef = useRef<HTMLDivElement>(null)

  const email = (orgUser as OrgUser)?.email || (user?.email as string | undefined)
  const userName = (orgUser as OrgUser)?.name || 
                   (user?.name as string | undefined) || 
                   email?.split('@')[0] || 'User'
  const userRole = (orgUser?.role as string | undefined) || 'viewer'

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setShowUserMenu(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Handle theme change
  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme)
    
    if (newTheme === 'system') {
      localStorage.removeItem('theme')
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
      document.documentElement.classList.toggle('dark', systemTheme === 'dark')
    } else {
      localStorage.setItem('theme', newTheme)
      document.documentElement.classList.toggle('dark', newTheme === 'dark')
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut()
    } catch (error) {
      console.error('Sign out failed:', error)
      // Still close the menu even if sign out fails
      setShowUserMenu(false)
    }
  }

  const getRoleColor = (role: string) => {
    switch (role.toLowerCase()) {
      case 'admin':
        return 'bg-red-100 text-red-700'
      case 'manager':
        return 'bg-yellow-100 text-yellow-700'
      case 'staff':
        return 'bg-blue-100 text-blue-700'
      default:
        return 'bg-gray-100 text-gray-700'
    }
  }

  const getRoleIcon = (role: string) => {
    switch (role.toLowerCase()) {
      case 'admin':
        return <Shield className="h-3 w-3" />
      default:
        return <User className="h-3 w-3" />
    }
  }

  return (
    <header className="flex items-center justify-between border-b bg-white dark:bg-gray-900 dark:border-gray-700 px-6 py-4 transition-colors">
      <div className="flex-1">
        {/* Breadcrumbs */}
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400 mb-1">
            {breadcrumbs.map((crumb, index) => (
              <React.Fragment key={index}>
                {index > 0 && <span>/</span>}
                {crumb.href ? (
                  <a 
                    href={crumb.href}
                    className="hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                  >
                    {crumb.label}
                  </a>
                ) : (
                  <span className="text-gray-900 dark:text-gray-100">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}
        
        {/* Title and Subtitle */}
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Custom Action */}
        {action && <div>{action}</div>}

        {/* User Menu */}
        {email && (
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-medium">
                    {userName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="hidden sm:block text-left">
                  <p className="font-medium truncate max-w-32">{userName}</p>
                  <div className="flex items-center gap-1">
                    {getRoleIcon(userRole)}
                    <span className="text-xs text-gray-500 dark:text-gray-400 capitalize">
                      {userRole}
                    </span>
                  </div>
                </div>
              </div>
              <ChevronDown className="h-4 w-4" />
            </button>

            {/* User Dropdown */}
            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                  className="absolute right-0 mt-2 w-64 bg-white dark:bg-gray-800 rounded-lg shadow-lg border dark:border-gray-700 py-1 z-50"
                >
                  {/* User Info */}
                  <div className="px-4 py-3 border-b dark:border-gray-700">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
                        <span className="text-white font-medium">
                          {userName.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
                          {userName}
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-400 truncate">
                          {email}
                        </p>
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getRoleColor(userRole)}`}>
                          {getRoleIcon(userRole)}
                          {userRole}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Menu Items */}
                  <div className="py-1">
                    <Link href="/profile" className="flex items-center gap-3 w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                      <User className="h-4 w-4" />
                      Profile
                    </Link>

                    <Link href="/settings" className="flex items-center gap-3 w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                      <Settings className="h-4 w-4" />
                      Settings
                    </Link>

                    {/* Theme Selector */}
                    <div className="px-4 py-2">
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                        Theme
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleThemeChange('light')}
                          className={`flex items-center gap-2 px-2 py-1 rounded text-xs font-medium transition-colors ${
                            theme === 'light' 
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' 
                              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700'
                          }`}
                        >
                          <Sun className="h-3 w-3" />
                          Light
                        </button>
                        <button
                          onClick={() => handleThemeChange('dark')}
                          className={`flex items-center gap-2 px-2 py-1 rounded text-xs font-medium transition-colors ${
                            theme === 'dark' 
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' 
                              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700'
                          }`}
                        >
                          <Moon className="h-3 w-3" />
                          Dark
                        </button>
                        <button
                          onClick={() => handleThemeChange('system')}
                          className={`flex items-center gap-2 px-2 py-1 rounded text-xs font-medium transition-colors ${
                            theme === 'system' 
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' 
                              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700'
                          }`}
                        >
                          <Laptop className="h-3 w-3" />
                          Auto
                        </button>
                      </div>
                    </div>

                    <hr className="my-1 border-gray-200 dark:border-gray-700" />
                    
                    <button className="flex items-center gap-3 w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                      <HelpCircle className="h-4 w-4" />
                      Help & Support
                    </button>

                    <button
                      onClick={handleSignOut}
                      className="flex items-center gap-3 w-full px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Mobile user info when no email */}
        {!email && (
          <div className="text-sm text-gray-500 dark:text-gray-400">
            Not signed in
          </div>
        )}
      </div>
    </header>
  )
}