'use client'

import React from 'react'
import { formatDate, truncateText } from '../lib/utils'

interface DashboardStatsProps {
  stats: {
    totalItems: number
    activeReports: number
    pendingClaims: number
    resolvedToday: number
    recentActivity: Array<{
      id: string
      textual_desc: string
      status: string
      created_at: string
      updated_at: string
      storage_locations?: {
        name: string
      }
    }>
  }
}

export function DashboardStats({ stats }: DashboardStatsProps) {
  return (
    <main className="flex-1 overflow-auto p-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard 
          title="Total Found Items" 
          value={stats.totalItems} 
          change="+12%"
          icon="📦"
        />
        <StatCard 
          title="Active Lost Reports" 
          value={stats.activeReports} 
          change="+5%"
          icon="🔍"
        />
        <StatCard 
          title="Pending Claims" 
          value={stats.pendingClaims} 
          change="-2%"
          icon="✅"
        />
        <StatCard 
          title="Resolved Today" 
          value={stats.resolvedToday} 
          change="+20%"
          icon="🎯"
        />
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
        <div className="space-y-3">
          {stats.recentActivity.length > 0 ? (
            stats.recentActivity.map((activity) => (
              <ActivityItem 
                key={activity.id}
                action="Item found"
                description={truncateText(activity.textual_desc, 50)}
                time={formatDate(new Date(activity.updated_at))}
                user={activity.storage_locations?.name || 'Unknown Location'}
              />
            ))
          ) : (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-2">📋</div>
              <p>No recent activity</p>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

function StatCard({ title, value, change, icon }: { 
  title: string; 
  value: number; 
  change: string; 
  icon: string;
}) {
  const isPositive = change.startsWith('+')
  
  return (
    <div className="bg-white rounded-lg shadow-sm border p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
          <p className={`text-xs mt-1 ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {change} from yesterday
          </p>
        </div>
        <div className="text-3xl">{icon}</div>
      </div>
    </div>
  )
}

function ActivityItem({ action, description, time, user }: {
  action: string;
  description: string;
  time: string;
  user: string;
}) {
  return (
    <div className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded">
      <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
        <span className="text-sm">🔔</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900">
          {action}: {description}
        </p>
        <p className="text-xs text-gray-500">
          By {user} • {time}
        </p>
      </div>
    </div>
  )
}
