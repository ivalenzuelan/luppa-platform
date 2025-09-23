import React from 'react'
import { Sidebar } from '../components/Sidebar'
import { Header } from '../components/Header'
import { DashboardStats } from '../components/DashboardStats'
import { ProtectedRoute } from '@/components/ProtectedRoute'

export default async function DashboardPage() {
  // Fetch real statistics from the API
  let stats = {
    totalItems: 0,
    activeReports: 0,
    pendingClaims: 0,
    resolvedToday: 0,
    recentActivity: []
  }

  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/stats`, {
      cache: 'no-store' // Always fetch fresh data
    })
    if (response.ok) {
      stats = await response.json()
    }
  } catch (error) {
    console.error('Error fetching stats:', error)
    // Fallback to default values if API fails
  }

  return (
    <ProtectedRoute requiredRole="viewer">
      <div className="flex h-screen">
        {/* Sidebar */}
        <div className="w-64 flex-shrink-0">
          <Sidebar />
        </div>
        
        {/* Main content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header title="Dashboard" />
          
          <DashboardStats stats={stats} />
        </div>
      </div>
    </ProtectedRoute>
  )
}