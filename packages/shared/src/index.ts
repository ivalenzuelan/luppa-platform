// Main exports
export * from './types'
export * from './utils/types'

// Convenience re-exports
export type { SupabaseClient } from '@supabase/supabase-js'

// Re-export database types for easy access (avoiding conflicts)
export type {
  Database,
  FoundItem,
  LostReport,
  Question,
  Conversation,
  Message,
  ItemStatus,
  ReportStatus,
  DecisionType,
  ClaimStatus
} from './types/database'