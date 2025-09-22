'use client'

import React from 'react'
import { FoundItem, ItemStatus } from '@luppa/shared'
import { formatDate, truncateText } from '../lib/utils'

interface FoundItemWithLocation extends FoundItem {
  storage_locations?: {
    id: string
    name: string
    address: string
  }
}

export function FoundItemsList() {
  const [items, setItems] = React.useState<FoundItemWithLocation[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [filter, setFilter] = React.useState<ItemStatus | 'all'>('all')

  // Fetch items from API
  React.useEffect(() => {
    const fetchItems = async () => {
      try {
        setLoading(true)
        const response = await fetch('/api/items')
        if (!response.ok) {
          throw new Error('Failed to fetch items')
        }
        const data = await response.json()
        setItems(data.items || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred')
        console.error('Error fetching items:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchItems()
  }, [])

  const filteredItems = items.filter(item => 
    filter === 'all' || item.status === filter
  )

  const getStatusColor = (status: ItemStatus) => {
    switch (status) {
      case 'stored':
        return 'bg-blue-100 text-blue-800'
      case 'claimed':
        return 'bg-green-100 text-green-800'
      case 'disposed':
        return 'bg-gray-100 text-gray-800'
      case 'transferred':
        return 'bg-purple-100 text-purple-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading items...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="text-red-400 text-6xl mb-4">⚠️</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Error loading items</h3>
          <p className="text-gray-500 mb-4">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Filters */}
      <div className="mb-6">
        <div className="flex items-center space-x-4">
          <label className="text-sm font-medium text-gray-700">Filter by status:</label>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as ItemStatus | 'all')}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Items</option>
            <option value="stored">Stored</option>
            <option value="claimed">Claimed</option>
            <option value="disposed">Disposed</option>
            <option value="transferred">Transferred</option>
          </select>
        </div>
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredItems.map((item) => (
          <div key={item.id} className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900">
                  {item.brand && item.model ? `${item.brand} ${item.model}` : item.category}
                </h3>
                <p className="text-sm text-gray-600">{item.category}</p>
              </div>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
                {item.status}
              </span>
            </div>

            <div className="space-y-2 mb-4">
              {item.color_primary && (
                <p className="text-sm text-gray-700">
                  <span className="font-medium">Color:</span> {item.color_primary}
                </p>
              )}
              <p className="text-sm text-gray-700">
                <span className="font-medium">Found at:</span> {item.found_at_place}
              </p>
              <p className="text-sm text-gray-700">
                <span className="font-medium">Found on:</span> {formatDate(new Date(item.found_at_ts))}
              </p>
              {item.storage_locations && (
                <p className="text-sm text-gray-700">
                  <span className="font-medium">Storage:</span> {item.storage_locations.name}
                </p>
              )}
            </div>

            <p className="text-sm text-gray-600 mb-4">
              {truncateText(item.textual_desc, 100)}
            </p>

            <div className="flex space-x-2">
              <button className="flex-1 bg-blue-600 text-white px-3 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors">
                View Details
              </button>
              <button className="flex-1 border border-gray-300 text-gray-700 px-3 py-2 rounded-md text-sm font-medium hover:bg-gray-50 transition-colors">
                Edit
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredItems.length === 0 && (
        <div className="text-center py-12">
          <div className="text-gray-400 text-6xl mb-4">📦</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No items found</h3>
          <p className="text-gray-500">
            {filter === 'all' 
              ? 'No items have been found yet.' 
              : `No items with status "${filter}" found.`
            }
          </p>
        </div>
      )}
    </div>
  )
}
