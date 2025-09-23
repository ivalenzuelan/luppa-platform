import React from 'react'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { Sidebar } from '@/components/Sidebar'
import { Header } from '@/components/Header'
import { AddMemberForm } from '@/components/admin/AddMemberForm'
import { MembersTable } from '@/components/admin/MembersTable'

export default function AdminPage() {
  return (
    <ProtectedRoute requiredRole="admin">
      <div className="flex h-screen">
        <div className="w-64 flex-shrink-0">
          <Sidebar />
        </div>
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header title="Admin" />
          <main className="flex-1 overflow-auto p-6">
            <div className="grid gap-6">
              <AddMemberForm />
              <MembersTable />
            </div>
          </main>
        </div>
      </div>
    </ProtectedRoute>
  )
}


