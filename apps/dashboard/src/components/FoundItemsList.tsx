'use client'

import React, { useCallback, useMemo } from 'react'
import { FoundItem, ItemStatus } from '@luppa/shared'
import { formatDate, truncateText } from '../lib/utils'
import { Search, Filter, RefreshCw, Package, Eye, Edit2, Calendar, MapPin, Palette } from 'lucide-react'

interface FoundItemWithLocation extends FoundItem {
  storage_locations?: {
    id: string
    name: string
    address: string
  }
}

interface FoundItemsListProps {
  initialItems?: FoundItemWithLocation[]
  onItemClick?: (item: FoundItemWithLocation) => void
  onEditItem?: (item: FoundItemWithLocation) => void
}

export function FoundItemsList({ 
  initialItems = [], 
  onItemClick, 
  onEditItem 
}: FoundItemsListProps) {
  const [items, setItems] = React.useState<FoundItemWithLocation[]>(initialItems)
  const [loading, setLoading] = React.useState(!initialItems.length)
  const [error, setError] = React.useState<string | null>(null)
  const [filter, setFilter] = React.useState<ItemStatus | 'all'>('all')
  const [searchQuery, setSearchQuery] = React.useState('')
  const [sortBy, setSortBy] = React.useState<'date' | 'category' | 'status'>('date')
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('desc')
  const [refreshing, setRefreshing] = React.useState(false)

  const fetchItems = useCallback(async (showRefreshing = false) => {
    try {
      if (showRefreshing) setRefreshing(true)
      else setLoading(true)
      
      const response = await fetch('/api/items', {
        headers: {
          'Cache-Control': 'no-cache',
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`)
      }
      
      const data = await response.json()
      setItems(data.items || [])
      setError(null)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch items'
      setError(errorMessage)
      console.error('Error fetching items:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  // Initial fetch
  React.useEffect(() => {
    if (!initialItems.length) {
      fetchItems()
    }
  }, [fetchItems, initialItems.length])

  const filteredAndSortedItems = useMemo(() => {
    let filtered = items.filter(item => {
      const matchesStatus = filter === 'all' || item.status === filter
      const matchesSearch = !searchQuery || 
        item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.brand?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.model?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.textual_desc.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.found_at_place.toLowerCase().includes(searchQuery.toLowerCase())
      
      return matchesStatus && matchesSearch
    })

    // Sort items
    filtered.sort((a, b) => {
      let comparison = 0
      
      switch (sortBy) {
        case 'date':
          comparison = new Date(a.found_at_ts).getTime() - new Date(b.found_at_ts).getTime()
          break
        case 'category':
          comparison = a.category.localeCompare(b.category)
          break
        case 'status':
          comparison = a.status.localeCompare(b.status)
          break
      }
      
      return sortOrder === 'desc' ? -comparison : comparison
    })

    return filtered
  }, [items, filter, searchQuery, sortBy, sortOrder])

  const statusCounts = useMemo(() => {
    return items.reduce((acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1
      acc.all = (acc.all || 0) + 1
      return acc
    }, {} as Record<string, number>)
  }, [items])

  const getStatusConfig = useCallback((status: ItemStatus) => {
    const configs = {
      stored: { color: 'bg-blue-100 text-blue-800 border-blue-200', icon: '📦' },
      claimed: { color: 'bg-green-100 text-green-800 border-green-200', icon: '✅' },
      disposed: { color: 'bg-gray-100 text-gray-800 border-gray-200', icon: '🗑️' },
      transferred: { color: 'bg-purple-100 text-purple-800 border-purple-200', icon: '📤' },
    }
    return configs[status] || { color: 'bg-gray-100 text-gray-800 border-gray-200', icon: '❓' }
  }, [])

  const handleRefresh = useCallback(() => {
    fetchItems(true)
  }, [fetchItems])

  const toggleSort = useCallback((newSortBy: typeof sortBy) => {
    if (sortBy === newSortBy) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(newSortBy)
      setSortOrder('desc')
    }
  }, [sortBy])

  if (loading) {
    return <LoadingState />
  }

  if (error) {
    return <ErrorState error={error} onRetry={() => fetchItems()} />
  }

  return (
    <div className="space-y-6">
      {/* Header with Search and Actions */}
      <div className="bg-white rounded-lg border p-6">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="text"
                placeholder="Search items by category, brand, description..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Filters and Sort */}
        <div className="mt-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <div className="flex items-center gap-3">
            <Filter className="h-4 w-4 text-gray-500" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as ItemStatus | 'all')}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Items ({statusCounts.all || 0})</option>
              <option value="stored">Stored ({statusCounts.stored || 0})</option>
              <option value="claimed">Claimed ({statusCounts.claimed || 0})</option>
              <option value="disposed">Disposed ({statusCounts.disposed || 0})</option>
              <option value="transferred">Transferred ({statusCounts.transferred || 0})</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Sort by:</span>
            <button
              onClick={() => toggleSort('date')}
              className={`px-3 py-1 text-sm rounded-md transition-colors ${
                sortBy === 'date' 
                  ? 'bg-blue-100 text-blue-700' 
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Date {sortBy === 'date' && (sortOrder === 'desc' ? '↓' : '↑')}
            </button>
            <button
              onClick={() => toggleSort('category')}
              className={`px-3 py-1 text-sm rounded-md transition-colors ${
                sortBy === 'category' 
                  ? 'bg-blue-100 text-blue-700' 
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Category {sortBy === 'category' && (sortOrder === 'desc' ? '↓' : '↑')}
            </button>
            <button
              onClick={() => toggleSort('status')}
              className={`px-3 py-1 text-sm rounded-md transition-colors ${
                sortBy === 'status' 
                  ? 'bg-blue-100 text-blue-700' 
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Status {sortBy === 'status' && (sortOrder === 'desc' ? '↓' : '↑')}
            </button>
          </div>
        </div>
      </div>

      {/* Items Grid */}
      {filteredAndSortedItems.length > 0 ? (
        <>
          <div className="text-sm text-gray-600 px-1">
            Showing {filteredAndSortedItems.length} of {items.length} items
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredAndSortedItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                statusConfig={getStatusConfig(item.status)}
                onViewDetails={onItemClick}
                onEdit={onEditItem}
              />
            ))}
          </div>
        </>
      ) : (
        <EmptyState 
          hasSearch={!!searchQuery} 
          hasFilter={filter !== 'all'} 
          filterType={filter}
          onClearFilters={() => {
            setSearchQuery('')
            setFilter('all')
          }}
        />
      )}
    </div>
  )
}

// Extracted components for better organization
function LoadingState() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading items...</p>
      </div>
    </div>
  )
}

function ErrorState({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="text-center py-12">
      <div className="text-red-400 text-6xl mb-4">⚠️</div>
      <h3 className="text-lg font-medium text-gray-900 mb-2">Error loading items</h3>
      <p className="text-gray-500 mb-4">{error}</p>
      <button 
        onClick={onRetry}
        className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
      >
        Try Again
      </button>
    </div>
  )
}

function ItemCard({ 
  item, 
  statusConfig,
  onViewDetails,
  onEdit
}: {
  item: FoundItemWithLocation
  statusConfig: { color: string; icon: string }
  onViewDetails?: (item: FoundItemWithLocation) => void
  onEdit?: (item: FoundItemWithLocation) => void
}) {
  return (
    <div className="bg-white rounded-lg border hover:shadow-md transition-all duration-200 hover:border-gray-300 group">
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-gray-900 truncate">
              {item.brand && item.model ? `${item.brand} ${item.model}` : item.category}
            </h3>
            <p className="text-sm text-gray-600">{item.category}</p>
          </div>
          <span className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border ${statusConfig.color}`}>
            <span>{statusConfig.icon}</span>
            {item.status}
          </span>
        </div>

        <div className="space-y-3 mb-4">
          {item.color_primary && (
            <div className="flex items-center gap-2 text-sm text-gray-700">
              <Palette className="h-4 w-4 text-gray-400" />
              <span className="font-medium">Color:</span> 
              <span>{item.color_primary}</span>
            </div>
          )}
          
          <div className="flex items-center gap-2 text-sm text-gray-700">
            <MapPin className="h-4 w-4 text-gray-400" />
            <span className="font-medium">Found at:</span> 
            <span className="truncate">{item.found_at_place}</span>
          </div>
          
          <div className="flex items-center gap-2 text-sm text-gray-700">
            <Calendar className="h-4 w-4 text-gray-400" />
            <span className="font-medium">Found on:</span> 
            <span>{formatDate(new Date(item.found_at_ts))}</span>
          </div>
          
          {item.storage_locations && (
            <div className="flex items-center gap-2 text-sm text-gray-700">
              <Package className="h-4 w-4 text-gray-400" />
              <span className="font-medium">Storage:</span> 
              <span className="truncate">{item.storage_locations.name}</span>
            </div>
          )}
        </div>

        {item.textual_desc && (
          <p className="text-sm text-gray-600 mb-4 line-clamp-2">
            {truncateText(item.textual_desc, 120)}
          </p>
        )}

        <div className="flex gap-2">
          <button 
            onClick={() => onViewDetails?.(item)}
            className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white px-3 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            <Eye className="h-4 w-4" />
            View Details
          </button>
          <button 
            onClick={() => onEdit?.(item)}
            className="flex-1 flex items-center justify-center gap-2 border border-gray-300 text-gray-700 px-3 py-2 rounded-md text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <Edit2 className="h-4 w-4" />
            Edit
          </button>
        </div>
      </div>
    </div>
  )
}

function EmptyState({ 
  hasSearch, 
  hasFilter, 
  filterType, 
  onClearFilters 
}: {
  hasSearch: boolean
  hasFilter: boolean
  filterType: string
  onClearFilters: () => void
}) {
  return (
    <div className="text-center py-12">
      <div className="text-gray-400 text-6xl mb-4">
        {hasSearch || hasFilter ? '🔍' : '📦'}
      </div>
      <h3 className="text-lg font-medium text-gray-900 mb-2">
        {hasSearch || hasFilter ? 'No matching items found' : 'No items found'}
      </h3>
      <p className="text-gray-500 mb-4">
        {hasSearch || hasFilter
          ? `No items match your current search and filter criteria.${hasFilter ? ` Try adjusting your filters or search terms.` : ''}`
          : 'No items have been found yet. Items will appear here once they are reported.'
        }
      </p>
      {(hasSearch || hasFilter) && (
        <button
          onClick={onClearFilters}
          className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}