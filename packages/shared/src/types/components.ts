// Widget component props
import type { MatchCandidate, FoundItem, ItemStatus } from './database'

export interface LuppaWidgetProps {
    orgId: string
    userId?: string
    theme?: 'light' | 'dark' | 'auto'
    language?: string
    initialMessage?: string
    onConversationStart?: (conversationId: string) => void
    onMatchFound?: (match: MatchCandidate) => void
    onError?: (error: Error) => void
  }
  
  // Dashboard component props
  export interface FoundItemsListProps {
    orgId: string
    filters?: {
      category?: string
      status?: ItemStatus
      dateRange?: { start: Date; end: Date }
    }
    onItemSelect?: (item: FoundItem) => void
    editable?: boolean
  }
  
  export interface ChatInterfaceProps {
    conversationId: string
    orgId: string
    userId: string
    height?: string
    showHeader?: boolean
    onSendMessage?: (message: string) => void
  }
  
  // Form types
  export interface FoundItemFormData {
    category: string
    brand: string
    model: string
    colorPrimary: string
    textualDesc: string
    foundAtTs: Date
    foundAtPlace: string
    storageId: string
    images: File[]
  }
  
  export interface LostReportFormData {
    category: string
    brand: string
    model: string
    colorPrimary: string
    textualDesc: string
    lostFromTs: Date
    lostToTs: Date
    lostPlace: string
    images: File[]
  }