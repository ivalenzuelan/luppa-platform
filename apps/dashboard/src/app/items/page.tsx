import React from 'react'
import { Sidebar } from '../../components/Sidebar'
import { Header } from '../../components/Header'
import { FoundItemsList } from '../../components/FoundItemsList'
import { ProtectedRoute } from '@/components/ProtectedRoute'

export default function ItemsPage() {
  return (
    <ProtectedRoute requiredRole="agent">
      <div className="flex h-screen">
        <div className="w-64 flex-shrink-0">
          <Sidebar />
        </div>
        
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header 
            title="Found Items" 
            action={
              <button className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
                Add New Item
              </button>
            }
          />
          
          <main className="flex-1 overflow-auto">
            <FoundItemsList />
          </main>
        </div>
      </div>
    </ProtectedRoute>
  )
}